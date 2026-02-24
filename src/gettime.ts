export function getISTTime(): string {
    const now = new Date();
    // IST is UTC+5:30
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffset - (now.getTimezoneOffset() * 60 * 1000));
    return istDate.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false
    });
}

// Usage Example (if running standalone)
if (require.main === module) {
    console.log('Current IST Time:', getISTTime());
}