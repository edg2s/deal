'use strict';

const
	express = require( 'express' ),
	fs = require( 'fs' ),
	less = require( 'less' ),
	http = require( 'http' ),
	socketIO = require( 'socket.io' ),
	Model = require( './Model' ),
	models = {},
	// The client draws 2 or 5 cards.
	MAX_DRAW_COUNT = 5,
	MAX_CHAT_LENGTH = 500;

function initApp() {
	const app = express();

	const stylesDir = __dirname + '/static/styles';
	// Compiled CSS by stylesheet name, with the mtime of its .less file.
	const compiledStyles = new Map();

	app.get( /^\/styles\/([a-z]+)\.css$/, async ( req, res, next ) => {
		const name = req.params[ 0 ];
		const filename = stylesDir + '/' + name + '.less';
		let stats;
		try {
			// The route pattern allows only lowercase letters in the name.
			// eslint-disable-next-line security/detect-non-literal-fs-filename
			stats = await fs.promises.stat( filename );
		} catch ( statErr ) {
			if ( statErr.code === 'ENOENT' ) {
				next();
				return;
			}
			throw statErr;
		}
		let cached = compiledStyles.get( name );
		if ( !cached || cached.mtimeMs !== stats.mtimeMs ) {
			// eslint-disable-next-line security/detect-non-literal-fs-filename
			const source = await fs.promises.readFile( filename, 'utf8' );
			const output = await less.render( source, {
				filename: filename,
				// Map to the .less files, which express.static serves next to the .css URLs.
				sourceMap: {
					sourceMapFileInline: true,
					sourceMapBasepath: stylesDir
				}
			} );
			cached = { mtimeMs: stats.mtimeMs, css: output.css };
			compiledStyles.set( name, cached );
		}
		res.type( 'css' ).send( cached.css );
	} );

	app.use( express.static( __dirname + '/static' ) );
	app.set( 'view engine', 'ejs' );

	app.get( '/', ( req, res ) => {
		res.render( 'index' );
	} );

	app.get( /^\/game\/([^/]+)$/, ( req, res ) => {
		const roomName = req.params[ 0 ];

		if ( roomName !== roomName.toLowerCase() ) {
			res.redirect( '/game/' + encodeURIComponent( roomName.toLowerCase() ) );
			return;
		}
		res.render( 'game', { roomName: roomName } );
	} );

	// Express calls an error handler only if it takes four arguments.
	// eslint-disable-next-line no-unused-vars
	app.use( ( err, req, res, next ) => {
		console.error( err );
		res.status( 500 ).type( 'text' ).send( 'Internal server error' );
	} );

	return app;
}

function createModel( context, roomName ) {
	const model = new Model( roomName );

	model.on( 'users', () => {
		context.broadcoast( 'users', model.users );
	} );

	model.on( 'cards', () => {
		context.broadcoast( 'cards', model.getVisibleCards() );
	} );

	model.on( 'state', () => {
		context.broadcoast( 'state', model.state );
	} );

	model.on( 'locale', () => {
		context.broadcoast( 'locale', model.locale );
	} );

	model.on( 'userOrder', () => {
		context.broadcoast( 'userOrder', model.userOrder );
	} );

	model.on( 'log', ( message, type ) => {
		context.broadcoast( 'log', message, type );
	} );

	return model;
}

function createServer( app ) {
	const server = http.createServer( app ).listen( 3003, () => {
		console.log( 'listening on http://localhost:3003' );
	} );
	const io = socketIO( server );
	io.on( 'connection', ( socket ) => {
		const
			roomName = socket.handshake.query.room,
			// token = socket.handshake.query.token,
			userId = socket.handshake.query.userId;

		socket.join( roomName );

		const context = {
			emit: socket.emit.bind( socket ),
			broadcoast: function () {
				const room = io.sockets.in( roomName );
				room.emit.apply( room, arguments );
			}
		};

		// Store username
		console.log( roomName + ': User ' + userId + ' connected' );
		context.emit( 'init', userId );

		models[ roomName ] = models[ roomName ] || createModel( context, roomName );

		const model = models[ roomName ];

		// Only send hidden cards to the user
		const sendHand = () => {
			context.emit( 'hand', model.getHand( userId ).hidden, Array.from( model.getStackedCards( userId ) ) );
		};
		model.on( 'cards', sendHand );

		// Initial broadcast
		model.emit( 'cards' );
		model.emit( 'users' );
		model.emit( 'state' );
		model.emit( 'locale' );
		model.emit( 'userOrder' );
		context.emit( 'logMessages', model.logMessages );

		socket.on( 'command', ( command, ...args ) => {
			switch ( command ) {
				case 'join': {
					model.addUser( userId );
					break;
				}
				case 'clear': {
					model.clear();
					context.broadcoast( 'clear' );
					context.broadcoast( 'sound', [ 'shuffle' ] );
					break;
				}
				case 'start': {
					model.start();
					context.broadcoast( 'sound', [ 'card', 'card', 'card', 'card' ], 150 );
					break;
				}
				case 'draw': {
					const count = args[ 0 ];
					if ( !Number.isInteger( count ) || count < 1 || count > MAX_DRAW_COUNT ) {
						break;
					}
					model.deal( userId, count );
					context.broadcoast( 'sound', Array( count ).fill( 'card' ), 300 );
					break;
				}
				case 'userName': {
					model.setUserName( userId, args[ 0 ] );
					break;
				}
				case 'locale': {
					if ( userId in model.users ) {
						model.setLocale( userId, args[ 0 ] );
					}
					break;
				}
				case 'chat': {
					const text = args[ 0 ];
					if ( typeof text !== 'string' ) {
						break;
					}
					model.chat( userId, text.trim().slice( 0, MAX_CHAT_LENGTH ) );
					break;
				}
			}
		} );

		socket.on( 'cardAction', ( command, ...args ) => {
			switch ( command ) {
				case 'property':
				case 'money':
				case 'action':
				case 'rotate':
				case 'passProperty':
				case 'passMoney':
				case 'undo':
				case 'discard':
				case 'reorder':
				case 'stack': {
					model[ command ].apply( model, [ userId ].concat( args ) );
					break;
				}
			}
			switch ( command ) {
				case 'property':
				case 'money':
				case 'action':
				case 'passProperty':
				case 'passMoney':
				case 'undo':
				case 'discard': {
					context.broadcoast( 'sound', [ 'card' ] );
					break;
				}
			}
		} );

		socket.on( 'disconnect', () => {
			console.log( roomName + ': User ' + userId + ' disconnected' );
			model.off( 'cards', sendHand );
		} );
	} );
}

createServer( initApp() );
