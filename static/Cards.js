window.Cards = {
	locale: 'gb',
	currency: function ( value ) {
		return Cards.data.currency[ Cards.locale ] + value + 'm';
	},
	isMobile: !!navigator.userAgent.match( /Android|BlackBerry|iPhone|iPad|iPod|Opera Mini|IEMobile/i ),
	audio: {
		card: new Audio( '../audio/card.mp3' ),
		shuffle: new Audio( '../audio/shuffle.mp3' )
	},
	playSequence: function ( sounds, spacing ) {
		const sound = Cards.audio[ sounds[ 0 ] ].cloneNode();
		if ( sounds.length > 1 ) {
			if ( spacing ) {
				setTimeout( () => {
					Cards.playSequence( sounds.slice( 1 ), spacing );
				}, spacing );
			} else {
				$( sound ).one( 'ended', () => {
					Cards.playSequence( sounds.slice( 1 ) );
				} );
			}
		}
		sound.volume = 0.5;
		sound.play();
	}
};

// Touch screens do not send drag events, so make them from touch events.
// Hold to drag, so that a swipe still scrolls and a tap still clicks.
MobileDragDrop.polyfill( {
	holdToDrag: 300,
	// The default uses composedPath(), which is empty when holdToDrag calls it
	// after the touchstart event. The event target stays.
	tryFindDraggableTarget: ( e ) => {
		const draggableElement = e.target.closest( '[draggable]' );
		return draggableElement && draggableElement.draggable ? draggableElement : undefined;
	},
	// Scroll the hand when a card is dragged near its edge
	dragImageTranslateOverride: MobileDragDrop.scrollBehaviourDragImageTranslateOverride
} );
// iOS Safari needs a listener that is not passive, so that a drag can stop the page scroll
window.addEventListener( 'touchmove', () => {}, { passive: false } );

OO.ui.isMobile = function () {
	return Cards.isMobile;
};
