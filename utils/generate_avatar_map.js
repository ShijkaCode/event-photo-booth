const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT_DIR, 'new-data.txt');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets', 'pixel_art_no_bg');
const OUTPUT_FILE = path.join(ROOT_DIR, 'avatar_map.js');

// Cyrillic to Latin Transliteration Map (Mongolian standard-ish)
const cyrillicToLatin = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'ye', 'ё': 'yo',
    'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'i', 'к': 'k', 'л': 'l', 'м': 'm',
    'н': 'n', 'о': 'o', 'ө': 'u', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't',
    'у': 'u', 'ү': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh',
    'щ': 'sh', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
    'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'Ye', 'Ё': 'Yo',
    'Ж': 'J', 'З': 'Z', 'И': 'I', 'Й': 'I', 'К': 'K', 'Л': 'L', 'М': 'M',
    'Н': 'N', 'О': 'O', 'Ө': 'U', 'П': 'P', 'Р': 'R', 'С': 'S', 'Т': 'T',
    'У': 'U', 'Ү': 'U', 'Ф': 'F', 'Х': 'Kh', 'Ц': 'Ts', 'Ч': 'Ch', 'Ш': 'Sh',
    'Щ': 'Sh', 'Ъ': '', 'Ы': 'Y', 'Ь': '', 'Э': 'E', 'Ю': 'Yu', 'Я': 'Ya'
};

function transliterate(text) {
    return text.split('').map(char => cyrillicToLatin[char] || char).join('');
}

function getEmployeeData() {
    const content = fs.readFileSync(DATA_FILE, 'utf-8');
    const lines = content.split('\n');
    const employees = [];

    lines.forEach(line => {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 4 && /^\d+$/.test(parts[0])) {
            const company = parts[1];
            const name = parts[3]; 
            if (company && name) {
                employees.push({ company, name });
            }
        }
    });
    return employees;
}

function getAvatarFiles() {
    const files = [];
    if (!fs.existsSync(ASSETS_DIR)) return files;

    const companies = fs.readdirSync(ASSETS_DIR);
    companies.forEach(company => {
        const companyDir = path.join(ASSETS_DIR, company);
        if (fs.statSync(companyDir).isDirectory()) {
            const images = fs.readdirSync(companyDir);
            images.forEach(image => {
                if (image.endsWith('_sprite.png')) {
                    files.push({
                        company: company,
                        filename: image,
                        namePart: image.replace('_sprite.png', '').toLowerCase(),
                        path: `assets/pixel_art_no_bg/${company}/${image}`
                    });
                }
            });
        }
    });
    return files;
}

function normalize(str) {
    return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function generateMap() {
    const employees = getEmployeeData();
    const avatars = getAvatarFiles();
    const map = {};

    console.log(`Found ${employees.length} employees and ${avatars.length} avatars.`);

    employees.forEach(emp => {
        const companyAvatars = avatars.filter(a => a.company.toLowerCase() === emp.company.toLowerCase());
        
        const empNameLower = emp.name.toLowerCase();
        const empNameLatin = transliterate(emp.name).toLowerCase();
        
        // Strategy 1: Direct Cyrillic match
        let match = companyAvatars.find(a => a.namePart === empNameLower);

        // Strategy 2: Direct Latin match
        if (!match) {
            match = companyAvatars.find(a => a.namePart === empNameLatin);
        }

        // Strategy 3: Handle suffix variations (e.g. "Nurbol" matches "Nurbol.b")
        if (!match) {
            match = companyAvatars.find(a => a.namePart.startsWith(empNameLatin + '.') || a.namePart.startsWith(empNameLatin + '_') || a.namePart.startsWith(empNameLatin + ' '));
        }

        // Strategy 4: Handle 'kh' vs 'h' and 'uu' vs 'u'
        if (!match) {
            const altLatin = empNameLatin.replace(/kh/g, 'h').replace(/uu/g, 'u');
            match = companyAvatars.find(a => {
                const aNorm = a.namePart.replace(/kh/g, 'h').replace(/uu/g, 'u');
                return aNorm === altLatin || aNorm.startsWith(altLatin + '.');
            });
        }
        
        // Strategy 5: Special case for known oddities or reverse check
        // e.g. "Sanjaasuren FP" matches "Sanjaasuren"
        if (!match) {
             match = companyAvatars.find(a => a.namePart.includes(empNameLatin));
        }

        if (match) {
            const key = `${emp.company}_${emp.name}`;
            map[key] = match.path;
        } else {
            console.warn(`No avatar found for: ${emp.company} ${emp.name} (Latin: ${empNameLatin})`);
        }
    });

    const fileContent = `const AVATAR_MAP = ${JSON.stringify(map, null, 4)};\n`;
    fs.writeFileSync(OUTPUT_FILE, fileContent);
    console.log(`Map generated at ${OUTPUT_FILE} with ${Object.keys(map).length} entries.`);
}

generateMap();
