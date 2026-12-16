Cards.DroppableView = function () {
	this.droppable = false;

	this.$element.on( {
		'dragover dragenter': this.onDroppableOverOrEnter.bind( this ),
		dragleave: this.onDroppableLeave.bind( this ),
		drop: this.onDroppableDrop.bind( this )
	} );
};

OO.initClass( Cards.DroppableView );

// A class that uses this mixin defines isDroppable() and drop(). Defaults here
// would replace them, because OO.mixinClass copies over the class methods.

Cards.DroppableView.prototype.onDroppableOverOrEnter = function ( e ) {
	this.droppable = this.isDroppable();

	if ( this.droppable ) {
		this.$element.addClass( 'droppable' );
		e.preventDefault();
	}
};

Cards.DroppableView.prototype.onDroppableLeave = function () {
	this.droppable = false;
	// Avoid flicker
	setTimeout( () => {
		if ( !this.droppable ) {
			this.$element.removeClass( 'droppable' );
		}
	}, 50 );
};

Cards.DroppableView.prototype.onDroppableDrop = function () {
	if ( !this.droppable ) {
		return;
	}
	this.droppable = false;
	this.$element.removeClass( 'droppable' );

	this.drop();
};
