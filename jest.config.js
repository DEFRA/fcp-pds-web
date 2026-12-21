const config = {
  collectCoverage: true,
  collectCoverageFrom: [
    '**/*.js',
    '!**/*.test.js'
  ],
  coverageDirectory: 'test-output',
  coverageReporters: [
    'text-summary',
    'lcov',
    'cobertura'
  ],
  coveragePathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/test-output/',
    '<rootDir>/test/',
    '<rootDir>/jest.config.js',
    '<rootDir>/webpack.config.js',
    '<rootDir>/app/frontend/',
    '<rootDir>/app/frontend/js/',
    '<rootDir>/app/dist/',
    '<rootDir>/app/config',
    '<rootDir>/app/data/',
    '<rootDir>/eslint.config.js',
  ],
  modulePathIgnorePatterns: [
    'node_modules'
  ],
  reporters: [
    'default',
    [
      'jest-junit',
      {
        suiteName: 'jest tests',
        outputDirectory: 'test-output',
        outputName: 'junit.xml'
      }
    ]
  ],
  testEnvironment: 'node',
  testPathIgnorePatterns: [],
  setupFilesAfterEnv: ['./jest.setup.js'],
  verbose: true,
  transform: {}
}

export default config
