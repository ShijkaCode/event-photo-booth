const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse');
const { stringify } = require('csv-stringify');

const CSV_FILE_PATH = path.join(__dirname, '..', 'employees.csv');

/**
 * Writes employee data to the employees.csv file.
 * @param {Array<Object>} employees - The array of employee objects to write.
 * @returns {Promise<void>} A promise that resolves when the write operation is complete.
 */
function writeEmployeesToCsv(employees) {
    return new Promise((resolve, reject) => {
        stringify(employees, { header: true }, (err, output) => {
            if (err) return reject(err);
            fs.writeFile(CSV_FILE_PATH, output, (err) => {
                if (err) return reject(err);
                console.log(`Employee data written to ${CSV_FILE_PATH}`);
                resolve();
            });
        });
    });
}

/**
 * Reads employee data from the employees.csv file.
 * If the file does not exist, returns an empty array.
 * @returns {Promise<Array<Object>>} A promise that resolves with an array of employee objects.
 */
function readEmployeesFromCsv() {
    return new Promise((resolve, reject) => {
        fs.access(CSV_FILE_PATH, fs.constants.F_OK, (err) => {
            if (err) {
                // File does not exist, return empty array
                console.log(`employees.csv not found. Please create it manually.`);
                resolve([]);
            } else {
                // File exists, read it
                fs.readFile(CSV_FILE_PATH, { encoding: 'utf8' }, (err, data) => {
                    if (err) return reject(err);
                    parse(data, {
                        columns: true,
                        skip_empty_lines: true
                    }, (err, records) => {
                        if (err) return reject(err);
                        console.log(`Employee data loaded from ${CSV_FILE_PATH}: ${records.length} employees`);
                        resolve(records);
                    });
                });
            }
        });
    });
}

module.exports = {
    readEmployeesFromCsv,
    writeEmployeesToCsv
};