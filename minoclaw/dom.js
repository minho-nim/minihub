/** @overload
 * @param {'modal'} id
 * @returns {HTMLDialogElement} */
/** @overload
 * @param {'cut'|'turn'|'scene'|'dress'} id
 * @returns {HTMLCanvasElement} */
/** @overload
 * @param {'propSize'|'width'|'depth'|'volume'|'toyname'} id
 * @returns {HTMLInputElement} */
/** @overload
 * @param {'propDone'|'zoomLess'|'zoomMore'|'shelfEdit'|'previous'|'next'|'clearSlot'|'addShelf'|'studio'|'machines'|'ringPush'|'coin'|'undo'} id
 * @returns {HTMLButtonElement} */
/** @overload
 * @param {string} id
 * @returns {HTMLElement} */
/** @param {string} id */
export function $(id){
 return document.getElementById(id)
}
