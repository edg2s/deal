Cards.GameModel = class {
	constructor() {
		OO.EventEmitter.call( this );

		this.cards = {};
		this.users = {};
		this.userOrder = [];
		this.hand = [];
		this.stackedCardIds = [];
		this.state = 'init';
	}

	setCards( cards ) {
		this.cards = cards;
		this.emit( 'cards' );
	}

	setUsers( users ) {
		this.users = users;
		this.emit( 'users' );
	}

	setUserOrder( userOrder ) {
		this.userOrder = userOrder;
		this.emit( 'userOrder' );
	}

	setHand( hand, stackedCardIds ) {
		this.hand = hand;
		this.stackedCardIds = stackedCardIds;
		this.emit( 'hand' );
	}

	setLocale( locale ) {
		Cards.locale = locale;
		this.emit( 'locale' );
	}

	setState( state ) {
		this.state = state;
		this.emit( 'state' );
	}

	getHand( userId ) {
		return this.cards.hands[ userId ] || {
			property: [],
			money: [],
			hidden: 0
		};
	}
};

OO.mixinClass( Cards.GameModel, OO.EventEmitter );
