const llmsContent = `# Brampton Laser Clinic

Explore the 3D clinic, treatment guides and prices.

- [Treatment guides](/treatments)
- [Treatment gallery](/gallery)
- [Price list](/about)
- [Clinical studies](/studio)
- [Visit and contact](/contact)
`;

export function generateSeoHtml() {
    return {
        name: 'clinic-seo-plugin',

        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                if (req.url === '/llms.txt') {
                    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                    res.end(llmsContent);
                } else {
                    next();
                }
            });
        },

        generateBundle() {
            this.emitFile({
                type: 'asset',
                fileName: 'llms.txt',
                source: llmsContent,
            });
        },
    };
}
