'use strict';

const { defineConfig, globalIgnores } = require( 'eslint/config' );
const wikimedia = require( 'eslint-config-wikimedia/flat' );

module.exports = defineConfig( [
	globalIgnores( [ 'static/lib/' ] ),
	{
		files: [ '**/*.js' ],
		ignores: [ 'static/**' ],
		extends: [ wikimedia( 'common', 'node' ) ],
		languageOptions: {
			ecmaVersion: 'latest'
		}
	},
	{
		files: [ 'static/**/*.js' ],
		extends: [ wikimedia( 'client', 'jquery' ) ],
		languageOptions: {
			globals: {
				OO: 'readonly',
				io: 'readonly',
				MobileDragDrop: 'readonly',
				Cards: 'readonly'
			}
		}
	}
] );
