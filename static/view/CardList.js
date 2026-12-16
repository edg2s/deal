Cards.CardList = class CardList extends OO.ui.Widget {
	constructor( location, config ) {
		// Configuration initialization
		config = config || {};

		// Parent constructor
		super( config );

		this.location = location;
		// State of the current drag in the hand, see onHandDragStart
		this.handDrag = null;

		// Mixin constructors
		OO.ui.mixin.DraggableGroupElement.call( this, {
			$group: this.$element,
			...config
		} );

		this.on( 'reorder', () => this.updateStacks() );
		// Accept the drag, so that dragover and drop come to this list. Desktop
		// browsers do not need this, but the touch polyfill follows the spec.
		this.$element.on( 'dragenter', ( e ) => {
			if ( this.getDragItem() ) {
				e.preventDefault();
			}
		} );

		if ( location === 'hand' ) {
			// The hand applies a drop itself, see onHandDragEnd
			this.disconnect( this, {
				itemDrop: 'onItemDropOrDragEnd',
				itemDragEnd: 'onItemDropOrDragEnd'
			} );
			this.connect( this, { itemDragEnd: 'onHandDragEnd' } );
			this.$element.on( {
				dragstart: this.onHandDragStart.bind( this ),
				drop: this.onHandDrop.bind( this )
			} );
		}
	}

	/**
	 * Show each stacked card below the card to its left.
	 */
	updateStacks() {
		let depth = 0;
		this.items.forEach( ( item, index ) => {
			depth = item.isStacked && index > 0 ? depth + 1 : 0;
			item.$element
				.toggleClass( 'card-container-stacked', depth > 0 )
				.css( '--stack-depth', String( depth ) );
		} );
	}

	/**
	 * Get the position of the start of the hand content in the viewport.
	 *
	 * @return {Object} Left and top
	 */
	getHandOrigin() {
		const rect = this.$group[ 0 ].getBoundingClientRect();
		return { left: rect.left - this.$group[ 0 ].scrollLeft, top: rect.top };
	}

	/**
	 * Measure the hand when a drag starts. The layout does not change until the drop.
	 *
	 * @param {jQuery.Event} e Dragstart event
	 */
	onHandDragStart( e ) {
		const item = this.getDragItem();
		if ( !item ) {
			return;
		}
		const startIndex = this.items.indexOf( item );
		const wasStacked = item.isStacked && startIndex > 0;
		const nextItem = this.items[ startIndex + 1 ];
		// When the top card of a stack moves, the card below it becomes the new top card
		const promotedItem = !wasStacked && nextItem && nextItem.isStacked ? nextItem : null;
		if ( promotedItem ) {
			promotedItem.isStacked = false;
		}

		const origin = this.getHandOrigin();
		const getRect = ( other ) => {
			const rect = other.$element[ 0 ].getBoundingClientRect();
			return { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width };
		};
		const order = this.items.filter( ( other ) => other !== item );
		const columns = [];
		order.forEach( ( other ) => {
			if ( !other.isStacked || !columns.length ) {
				columns.push( { left: getRect( other ).left, cards: [] } );
			}
			columns[ columns.length - 1 ].cards.push( other );
		} );

		const itemRect = getRect( item );
		const rects = this.items.map( getRect );
		const lefts = rects.map( ( rect ) => rect.left ).sort( ( a, b ) => a - b );
		const columnSteps = lefts.slice( 1 )
			.map( ( left, index ) => left - lefts[ index ] )
			.filter( ( step ) => step > 1 );
		const originalEvent = e.originalEvent;

		this.handDrag = {
			item,
			startIndex,
			wasStacked,
			promotedItem,
			order,
			columns,
			// Distance between two columns
			columnStep: columnSteps.length ? Math.min( ...columnSteps ) : itemRect.width,
			// Distance between two cards in a stack, see .card-container-stacked
			stackStep: parseFloat( getComputedStyle( item.$element[ 0 ] ).fontSize ) * 4.5,
			rowTop: Math.min( ...rects.map( ( rect ) => rect.top ) ),
			// Pointer position on the dragged card
			grabX: originalEvent.clientX - origin.left - itemRect.left,
			grabY: originalEvent.clientY - origin.top - itemRect.top,
			target: null,
			isDropped: false
		};
	}

	/**
	 * Get where the dragged card goes, from where the dragged card is.
	 *
	 * Move the card sideways to put it between two stacks. Move it down onto
	 * a stack to put it in that stack. The depth in the stack comes from how
	 * far down the card is.
	 *
	 * @param {jQuery.Event} e Dragover or drop event
	 * @return {Object|null} Index in handDrag.order to insert at, the stacked
	 *  state, and the item and class for the drop marker
	 */
	getHandDropTarget( e ) {
		const drag = this.handDrag;
		const columns = drag.columns;
		if ( !columns.length ) {
			return null;
		}
		const origin = this.getHandOrigin();
		const originalEvent = e.originalEvent;
		const left = originalEvent.clientX - origin.left - drag.grabX;
		const top = originalEvent.clientY - origin.top - drag.grabY;

		const distance = ( column ) => Math.abs( column.left - left );
		const nearestColumn = columns.reduce(
			( best, column ) => ( distance( column ) < distance( best ) ? column : best )
		);
		const depth = Math.round( ( top - drag.rowTop ) / drag.stackStep );
		if ( depth >= 1 && distance( nearestColumn ) < drag.columnStep / 2 ) {
			const cards = nearestColumn.cards;
			const aboveItem = cards[ Math.min( depth, cards.length ) - 1 ];
			return {
				index: drag.order.indexOf( aboveItem ) + 1,
				isStacked: true,
				markerItem: aboveItem,
				markerClass: 'card-container-stack-target'
			};
		}

		const nextColumn = columns.find( ( column ) => column.left > left - drag.columnStep / 2 );
		if ( nextColumn ) {
			return {
				index: drag.order.indexOf( nextColumn.cards[ 0 ] ),
				isStacked: false,
				markerItem: nextColumn.cards[ 0 ],
				markerClass: 'card-container-insert-before'
			};
		}
		return {
			index: drag.order.length,
			isStacked: false,
			markerItem: columns[ columns.length - 1 ].cards[ 0 ],
			markerClass: 'card-container-insert-after'
		};
	}

	/**
	 * Check if a drop target puts the dragged card back where it was.
	 *
	 * @param {Object} drag See handDrag
	 * @param {Object|null} target See getHandDropTarget
	 * @return {boolean}
	 */
	isHandDropUnchanged( drag, target ) {
		return !target || (
			target.index === drag.startIndex &&
			target.isStacked === drag.wasStacked
		);
	}

	/**
	 * Show where the dragged card goes.
	 *
	 * @param {Object|null} target See getHandDropTarget, or null to hide the marker
	 */
	setHandDropMarker( target ) {
		this.items.forEach( ( item ) => {
			item.$element.removeClass( [
				'card-container-stack-target',
				'card-container-insert-before',
				'card-container-insert-after'
			] );
		} );
		if ( target && !this.isHandDropUnchanged( this.handDrag, target ) ) {
			// The following classes are used here:
			// * card-container-stack-target
			// * card-container-insert-before
			// * card-container-insert-after
			target.markerItem.$element.addClass( target.markerClass );
		}
	}

	/**
	 * @param {jQuery.Event} e Drop event
	 */
	onHandDrop( e ) {
		if ( !this.handDrag ) {
			return;
		}
		e.preventDefault();
		this.handDrag.target = this.getHandDropTarget( e );
		this.handDrag.isDropped = true;
	}

	/**
	 * Move the dragged card after a drop in the hand.
	 *
	 * A drag that ends anywhere else changes nothing in the hand.
	 */
	onHandDragEnd() {
		const drag = this.handDrag;
		this.handDrag = null;
		this.unsetDragItem();
		this.setHandDropMarker( null );
		if ( !drag ) {
			return;
		}

		const target = drag.target;
		const item = drag.item;
		const hasChanged = drag.isDropped && !this.isHandDropUnchanged( drag, target );

		if ( drag.promotedItem ) {
			if ( hasChanged ) {
				drag.promotedItem.setStacked( false );
			} else {
				drag.promotedItem.isStacked = true;
			}
		}
		if ( hasChanged ) {
			if ( target.index !== drag.startIndex ) {
				// Index before the item moves, like the 'reorder' event of DraggableGroupElement
				const newIndex = target.index + ( target.index >= drag.startIndex ? 1 : 0 );
				this.reorder( item, newIndex );
				this.emit( 'reorder', item, newIndex );
			}
			if ( item.isStacked !== target.isStacked ) {
				item.setStacked( target.isStacked );
			}
		}
		this.updateStacks();
	}
};

/* Setup */
OO.mixinClass( Cards.CardList, OO.ui.mixin.DraggableGroupElement );

/*
 * This method replaces the DraggableGroupElement method. OO.mixinClass copies
 * the mixin methods over the class methods, so it must come after it.
 */
Cards.CardList.prototype.onDragOver = function ( e ) {
	if ( !this.handDrag ) {
		OO.ui.mixin.DraggableGroupElement.prototype.onDragOver.call( this, e );
		return;
	}
	e.preventDefault();
	this.setHandDropMarker( this.getHandDropTarget( e ) );
};
