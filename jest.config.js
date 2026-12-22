// Not UTC, so that mixing up UTC and local time fails a test (workers inherit it)
process.env.TZ = 'Europe/Paris';

/** @type {import('ts-jest/dist/types').InitialOptionsTsJest} */
module.exports = {
  transform: {
    '^.+\\.(t|j)s$': '@swc/jest',
  },
  testPathIgnorePatterns: ['/node_modules/', '/build/'],
};
