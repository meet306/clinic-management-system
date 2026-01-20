const puppeteer = require('puppeteer');
const fs = require('fs-extra');
const path = require('path');
const hbs = require('handlebars');

const compile = async (templateName, data) => {
    try {
        // Try to find template in src/templates
        const filePath = path.join(__dirname, '../templates', `${templateName}.hbs`);
        console.log(`📄 Loading template: ${filePath}`);

        if (!await fs.pathExists(filePath)) {
            throw new Error(`Template not found: ${templateName}.hbs at ${filePath}`);
        }

        const html = await fs.readFile(filePath, 'utf-8');
        console.log(`✅ Template loaded successfully: ${templateName}.hbs`);
        return hbs.compile(html)(data);
    } catch (error) {
        console.error(`❌ Template compilation error for ${templateName}:`, error.message);
        throw error;
    }
};

const generatePdfBuffer = async (templateName, data) => {
    try {
        console.log(`🔄 Starting PDF generation for: ${templateName}`);
        const html = await compile(templateName, data);

        console.log('🌐 Launching Puppeteer browser...');
        const browser = await puppeteer.launch({
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
            headless: 'new'
        });

        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        console.log('📝 Generating PDF...');
        const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });

        await browser.close();
        console.log(`✅ PDF generated successfully: ${templateName}`);
        return pdfBuffer;
    } catch (error) {
        console.error(`❌ PDF Generation Error for ${templateName}:`);
        console.error('  Error message:', error.message);
        console.error('  Stack:', error.stack);
        throw error;
    }
};

module.exports = { generatePdfBuffer };
