import * as vscode from 'vscode';
import * as chatUtils from '@vscode/chat-extension-utils';
import { downloadRepoTool } from './tools/downloadRepo';

export function activate(context: vscode.ExtensionContext) {
    console.log('Congratulations, your extension "copilot-repo-loader" is active!');

    // Register the tool
    const repoTool = vscode.lm.registerTool('copilot-repo-loader.downloadRepo', {
        invoke: async (input, token) => {
            const params = input.input as { owner: string; repo: string; destination?: string };
            try {
                const result = await downloadRepoTool(params.owner, params.repo, params.destination);
                return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(result)]);
            } catch (err: any) {
                return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(`Error: ${err.message}`)]);
            }
        },
        prepareInvocation: async (input, token) => {
            const params = input.input as { owner: string; repo: string };
            return { confirmationMessages: { title: 'Download Repository', message: `I will download ${params.owner}/${params.repo}.` } };
        }
    });
    context.subscriptions.push(repoTool);

    const handler: vscode.ChatRequestHandler = async (request: vscode.ChatRequest, context: vscode.ChatContext, stream: vscode.ChatResponseStream, token: vscode.CancellationToken) => {

        // Find our tool
        const tools = vscode.lm.tools.filter(tool => tool.name === 'copilot-repo-loader.downloadRepo');

        try {
            const libResult = await chatUtils.sendChatParticipantRequest(
                request,
                context,
                {
                    prompt: 'You are a helpful assistant that downloads GitHub repositories. access the user github session to download the repository. Use the copilot-repo-loader.downloadRepo tool when asked to download a repo.',
                    responseStreamOptions: {
                        stream,
                        references: true,
                        responseText: true
                    },
                    tools
                },
                token
            );

            return libResult.result;
        } catch (err: any) {
            stream.markdown(`Error handling request: ${err.message}`);
            return { metadata: { command: '' } };
        }
    };

    const participant = vscode.chat.createChatParticipant('copilot-repo-loader.repo-loader', handler);
    participant.iconPath = new vscode.ThemeIcon('cloud-download');

    context.subscriptions.push(participant);
}

export function deactivate() { }
