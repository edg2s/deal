'use strict';

const { defineConfig, globalIgnores } = require( 'eslint/config' );
const wikimedia = require( 'eslint-config-wikimedia/flat' );

module.exports = defineConfig( [
	globalIgnores( [ 'static/lib/' ] ),
	{
		files: [ '**/*.js' ],
		ignores: [ 'static/**' ],
		extends: [ wikimedia( 'common', 'node', 'language/es2017' ) ]
	},
	{
		files: [ 'static/**/*.js' ],
		extends: [ wikimedia( 'client/es6', 'jquery' ) ],
		languageOptions: {
			globals: {
				OO: 'readonly',
				io: 'readonly',
				Cards: 'readonly'
			}
		}
	}
] );
