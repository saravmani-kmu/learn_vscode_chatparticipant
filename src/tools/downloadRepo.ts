import * as vscode from 'vscode';
import * as admZip from 'adm-zip';
import * as path from 'path';
import * as fs from 'fs';
import * as https from 'https';

export const downloadRepoTool = async (owner: string, repo: string, destination?: string) => {
    // 1. Get GitHub Session
    const session = await vscode.authentication.getSession('github', ['repo'], { createIfNone: true });
    if (!session) {
        throw new Error('GitHub authentication failed.');
    }

    // 2. Fetch Zipball URL
    const url = `https://api.github.com/repos/${owner}/${repo}/zipball`;
    const headers = {
        'Authorization': `Bearer ${session.accessToken}`,
        'User-Agent': 'VSCode-Copilot-Repo-Loader',
        'Accept': 'application/vnd.github.v3+json'
    };

    // 3. Download and Extract
    // We will download to a temporary location then extract.
    // For simplicity, using node https to download to buffer.

    return new Promise<string>((resolve, reject) => {
        const req = https.get(url, { headers }, (res) => {
            if (res.statusCode !== 200 && res.statusCode !== 302) {
                // Follow redirects? GitHub API redirects to codeload.
                if (res.statusCode === 302 && res.headers.location) {
                    // Follow redirect
                    https.get(res.headers.location, (res2) => {
                        handleResponse(res2, resolve, reject, owner, repo, destination);
                    });
                    return;
                }
                reject(new Error(`Failed to download repo: ${res.statusCode} ${res.statusMessage}`));
                return;
            }
            handleResponse(res, resolve, reject, owner, repo, destination);
        });

        req.on('error', (e) => reject(e));
        req.end();
    });
};

function handleResponse(res: any, resolve: any, reject: any, owner: string, repo: string, destination?: string) {
    const data: any[] = [];
    res.on('data', (chunk: any) => data.push(chunk));
    res.on('end', async () => {
        try {
            const buffer = Buffer.concat(data);
            const zip = new admZip(buffer);

            // Determine destination
            let destPath = destination;
            if (!destPath) {
                // Default to workspace folder or ask user?
                // For a tool call, we ideally return the path or let the agent know.
                // We'll extract to a temp folder for now or asking user might be too interactive for a backend tool?
                // Let's assume the user wants it in the current workspace if available, or a new folder.
                if (vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0) {
                    destPath = path.join(vscode.workspace.workspaceFolders[0].uri.fsPath, `${repo}-download`);
                } else {
                    // Fallback to tmp
                    destPath = path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', `${repo}-${Date.now()}`);
                }
            }

            zip.extractAllTo(destPath, true);

            // Open the folder?
            // vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(destPath), true);

            resolve(`Repository fetched and extracted to ${destPath}`);
        } catch (err) {
            reject(err);
        }
    });
}
