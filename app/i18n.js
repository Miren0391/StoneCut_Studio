'use strict';
// Two languages. The Gujarati text is the key; EN holds the English for it. {0}, {1} are filled in.
// Load before the other scripts. tests/i18n.test.js fails if any Gujarati text lacks its English.
const EN = {
  // colours
  'ક્રિસ્ટલ': 'Crystal', 'મોતી': 'Pearl', 'સિલ્વર': 'Silver', 'ગ્રે': 'Grey', 'કાળો': 'Black', 'શેમ્પેન': 'Champagne',
  'ગોલ્ડ': 'Gold', 'પીળો': 'Yellow', 'નારંગી': 'Orange', 'પીચ': 'Peach', 'રોઝ ગોલ્ડ': 'Rose gold', 'બ્રાઉન': 'Brown',
  'લાલ': 'Red', 'મરૂન': 'Maroon', 'રાણી': 'Magenta', 'ગુલાબી': 'Pink', 'આછો ગુલાબી': 'Light pink', 'લવન્ડર': 'Lavender',
  'જાંબલી': 'Purple', 'નેવી બ્લુ': 'Navy', 'વાદળી': 'Blue', 'આકાશી': 'Sky', 'આછો વાદળી': 'Aqua', 'મોરપીંછ': 'Teal',
  'મિન્ટ': 'Mint', 'લીલો': 'Green', 'ઘેરો લીલો': 'Emerald', 'મહેંદી': 'Olive',
  // shapes and names
  'ગોળ': 'Circle', 'ચોરસ': 'Square', 'લંબચોરસ': 'Rectangle', 'ત્રિકોણ': 'Triangle', 'હાર્ટ': 'Heart', 'તારો': 'Star',
  'ડાયમંડ': 'Diamond', 'ફૂલ': 'Flower', 'કેરી': 'Paisley', 'તાજ': 'Crown', 'ચંદ્ર': 'Moon', 'પંજો': 'Paw', 'પાન': 'Leaf', 'ષટ્કોણ': 'Hexagon', 'લીટી': 'Line',
  'દોરેલી લાઇન': 'Drawn line', 'છૂટા સ્ટોન': 'Loose stones', 'સ્ટોન ડિઝાઇન': 'Stone design', 'સ્ટોન ડિઝાઇનર': 'Stone Designer',
  // top bar
  'નવું': 'New', 'ખોલો': 'Open', 'સેવ કરો': 'Save', 'પાછું લો': 'Undo', 'ફરી કરો': 'Redo', 'ટૂલ': 'Tool', 'ભાષા': 'Language',
  'ડિઝાઇન ખસેડો': 'Move design', 'હાથથી દોરો': 'Draw', 'સ્ટોન સુધારો': 'Edit stones', 'સ્ટોન ઉમેરો': 'Add stone',
  'ચમક': 'Sparkle', 'કપડા પર જુઓ': 'See on garment', 'કામની શીટ': 'Work order', 'DXF એક્સપોર્ટ': 'Export DXF',
  'ગાઇડની PDF ડાઉનલોડ કરો': 'Download the guide as a PDF',
  // left side
  'ઉમેરો': 'Add', 'ફોટામાંથી ડિઝાઇન': 'Design from photo', 'SVG ફાઇલ લાવો': 'Import SVG', 'નીચે ફોટો રાખીને દોરો': 'Trace over a photo',
  'ફોટો કેટલો દેખાય': 'Photo visibility', 'ફોટાની પહોળાઈ mm': 'Photo width mm', 'નીચેનો ફોટો કાઢો': 'Remove the photo below',
  'લખાણ': 'Text', 'અહીં લખો. ઘણાં નામ હોય તો દરેક નવી લાઇનમાં': 'Type here. For many names, put each on its own line', 'ફોન્ટ': 'Font',
  'Nirmala UI (ગુજરાતી)': 'Nirmala UI (Gujarati)', 'Shruti (ગુજરાતી)': 'Shruti (Gujarati)', 'અક્ષર વચ્ચે %': 'Letter gap %',
  'જાડા અક્ષર': 'Bold', 'લખાણ ઉમેરો': 'Add text', 'ડિઝાઇન યાદી': 'Designs',
  'બતાવો': 'Show', 'છુપાવો': 'Hide', 'લૉક': 'Lock', 'અનલૉક': 'Unlock',
  'છુપાવેલી ડિઝાઇન DXF માં જતી નથી': 'Hidden designs are left out of the DXF', 'લૉક કરેલી ડિઝાઇન માઉસથી ખસતી નથી': 'Locked designs cannot be moved with the mouse',
  'મેનુ': 'Menu', 'પેનલ': 'Panels', 'ડિવાઇસનો ફોન્ટ': 'Device font',
  'શીટમાં કોઈ ડિઝાઇન પર ક્લિક કરો, એટલે કૉપી, જોડો અને બીજાં સેટિંગ અહીં ખૂલશે.': 'Click a design on the sheet to open Copy, Join and its other settings here.',
  // sheet
  'ડિઝાઇન શીટ': 'Design sheet', 'નાનું': 'Zoom out', 'મોટું': 'Zoom in', 'આખી શીટ': 'Fit sheet',
  // right side
  'સેટિંગ': 'Settings', 'ડાબેથી આકાર, લખાણ અથવા SVG ઉમેરો. પછી એને પસંદ કરશો એટલે સેટિંગ અહીં દેખાશે.': 'Add a shape, text or SVG from the left. Select it and its settings appear here.',
  '{0} સ્ટોન પસંદ કર્યા': '{0} stones selected', 'સાઇઝ': 'Size', 'રંગ': 'Colour', 'આ સ્ટોન કાઢી નાખો': 'Delete these stones',
  'સ્ટોન હાથથી સુધારેલા છે, એટલે માપ અને ગોઠવણી લૉક છે.': 'Stones were edited by hand, so size and layout are locked.', 'ફરી આપોઆપ ગોઠવો': 'Lay out automatically again',
  'પહોળાઈ': 'Width', 'ઊંચાઈ': 'Height', 'પહોળાઈ mm': 'Width mm', 'ઊંચાઈ mm': 'Height mm', 'ફેરવો °': 'Rotate °', 'વચ્ચેનું અંતર mm': 'Gap mm',
  'સ્ટોન ક્યાં મૂકવા': 'Where stones go', 'ફક્ત કિનારી': 'Outline only', 'ફક્ત અંદર': 'Fill only', 'કિનારી અને અંદર': 'Outline and fill', 'સ્ટોન નહીં, ફક્ત કટ લાઇન': 'No stones, cut line only',
  'વળાંક (વચ્ચે રાખો એટલે સીધું)': 'Arch (middle = straight)', 'આ લાઇન DXF માં CUT_LINE નામના અલગ લેયરમાં જશે.': 'This line goes on its own DXF layer named CUT_LINE.',
  'નવા સ્ટોનની સાઇઝ': 'New stone size', 'કિનારીની સાઇઝ': 'Outline size', 'નવા સ્ટોનનો રંગ': 'New stone colour', 'કિનારીનો રંગ': 'Outline colour',
  'અંદરની સાઇઝ': 'Fill size', 'અંદરની ગોઠવણી': 'Fill layout', 'મધપૂડો (વધુ સ્ટોન)': 'Honeycomb (more stones)', 'સીધી લાઇન': 'Straight rows', 'અંદરનો રંગ': 'Fill colour',
  'ફોટાના રંગ. કોઈ રંગ બદલવો હોય તો અહીં બદલો.': 'Photo colours. Change any of them here.',
  'આકાર જોડો / કાપો': 'Join / cut shapes', 'બીજી ડિઝાઇન (અથવા Shift + ક્લિક)': 'Second design (or Shift + click)',
  'જોડો': 'Join', 'આમાંથી કાપો': 'Cut from this', 'ફક્ત વચ્ચેનો ભાગ': 'Common part only', 'વચ્ચેનો ભાગ કાઢો': 'Remove common part',
  'બંનેને ભેગા કરીને એક આકાર બનાવો': 'Merge both into one shape', 'પસંદ કરેલી ડિઝાઇનમાંથી બીજી ડિઝાઇન જેટલો ભાગ કાપો': 'Cut the second design out of the selected one',
  'બંને જ્યાં ભેગા થાય એટલો જ ભાગ રાખો': 'Keep only where both overlap', 'બંને જ્યાં ભેગા થાય એ ભાગ કાઢો': 'Remove where both overlap',
  'આડું વચ્ચે': 'Centre across', 'ઊભું વચ્ચે': 'Centre up-down', 'શીટની પહોળાઈમાં વચ્ચે મૂકો': 'Centre on the sheet width', 'શીટની ઊંચાઈમાં વચ્ચે મૂકો': 'Centre on the sheet height',
  'ડાબું-જમણું ઊલટાવો': 'Flip left-right', 'ઉપર-નીચે ઊલટાવો': 'Flip up-down', 'કૉપી': 'Copy', 'કાઢી નાખો': 'Delete',
  'શીટ (mm)': 'Sheet (mm)', 'કાણાંનું માપ (mm)': 'Hole size (mm)', '{0} (સ્ટોન {1})': '{0} (stone {1})', '{0} કાણું': '{0} hole', 'ટેસ્ટ શીટ DXF': 'Test sheet DXF',
  'સ્ટોનની ગણતરી': 'Stone count', 'કુલ': 'Total', '{0} સ્ટોન એકબીજાને અડે છે': '{0} stones touch each other', '{0} સ્ટોન શીટની બહાર છે': '{0} stones are off the sheet', 'અડતા સ્ટોન કાઢો': 'Remove touching stones',
  // start and quick buttons
  'શું બનાવવું છે?': 'What will you make?', 'આકાર': 'A shape', 'નામ કે લખાણ': 'A name or text', 'ફોટો કે લોગો': 'A photo or logo', 'નમૂનો જુઓ': 'See a sample',
  'ઝડપી બટન': 'Quick buttons', 'વચ્ચે': 'Centre', 'ઊલટાવો': 'Flip', 'નમૂનો બને છે…': 'Making the sample…', 'નમૂનો તૈયાર છે. રંગ, માપ કે લખાણ બદલી જુઓ.': 'The sample is ready. Try changing its colours, size or text.',
  // waiting
  'ટૂલ ખૂલે છે…': 'Opening the tool…', 'આકાર બને છે…': 'Making the shape…', 'લખાણ બને છે…': 'Making the text…', 'ફાઇલ ખૂલે છે…': 'Opening the file…',
  'સ્ટોન ગોઠવાય છે…': 'Placing the stones…', 'DXF ફાઇલ બને છે…': 'Making the DXF file…', 'ફોટો બને છે…': 'Making the picture…', 'કામની શીટ બને છે…': 'Making the work order…', 'ગાઇડ આવે છે…': 'Getting the guide…',
  // messages
  'આ ડિઝાઇનમાં કોઈ લીટી મળી નહીં.': 'No lines were found in this design.', 'કંઈ બચતું નથી. બંને આકાર એકબીજા પર મૂકીને ફરી કરો.': 'Nothing is left. Place the two shapes over each other and try again.',
  'થઈ ગયું. સ્ટોન ફરી ગોઠવાયા છે, એટલે હાથથી કરેલા સુધારા ગયા. પાછું લેવા Ctrl+Z.': 'Done. Stones were laid out again, so hand edits are gone. Ctrl+Z to undo.', 'થઈ ગયું. પાછું લેવા Ctrl+Z.': 'Done. Ctrl+Z to undo.',
  'કોઈ સ્ટોન અડતા નથી.': 'No stones are touching.', '{0} અડતા સ્ટોન કાઢ્યા. ઉપરની ડિઝાઇન આખી રાખી છે.': 'Removed {0} touching stones. The design on top is kept whole.',
  'આ SVG ફાઇલ વાંચી શકાઈ નહીં.': 'This SVG file could not be read.', 'SVG માં કોઈ આકાર મળ્યો નહીં. લખાણને પહેલાં path / curves માં ફેરવો.': 'No shapes found in the SVG. Convert text to paths / curves first.',
  'ડિઝાઇન શીટથી મોટી હતી એટલે નાની કરી છે. જમણે સાચું માપ લખો.': 'The design was bigger than the sheet, so it was made smaller. Type the right size on the right.',
  '{0} ભાગ આવ્યા નથી (લખાણ, ફોટો અથવા લિંક). એને path માં ફેરવીને ફરી લાવો.': '{0} parts were skipped (text, photo or link). Convert them to paths and import again.',
  'પહેલાં લખાણ લખો.': 'Type some text first.', 'આ લખાણ બની શક્યું નહીં. બીજો ફોન્ટ પસંદ કરો.': 'This text could not be made. Choose another font.',
  'બધી લાઇન શીટમાં સમાતી નથી. અક્ષરની ઊંચાઈ ઘટાડો અથવા શીટ મોટી કરો.': 'The lines do not all fit. Use a smaller letter height or a bigger sheet.',
  'આ ડિઝાઇન લૉક છે. યાદીમાંથી લૉક ખોલો.': 'This design is locked. Unlock it in the list.', 'હાલની ડિઝાઇન બંધ કરીને નવી શરૂ કરવી છે?': 'Close the current design and start a new one?',
  'આ ફાઇલ ખૂલી નહીં. આ ટૂલમાંથી સેવ કરેલી .json ફાઇલ પસંદ કરો.': 'This file could not be opened. Choose a .json file saved from this tool.', 'ડિઝાઇન Downloads માં સેવ થઈ.': 'Design saved to Downloads.',
  '{0} ટેસ્ટ શીટ: ઉપરથી નીચે કાણાં {1} mm': '{0} test sheet: holes from top to bottom {1} mm',
  'ગાઇડ Downloads માં આવી.': 'The guide is in Downloads.', 'ગાઇડ ખૂલી નહીં. પેજ રિફ્રેશ કરીને ફરી કરો.': 'The guide did not load. Refresh the page and try again.',
  // photo
  'ફોટામાંથી સ્ટોન ડિઝાઇન': 'Stone design from a photo', 'ફોટાનો પ્રકાર': 'Kind of photo', 'લોગો / છાયા (એક રંગ)': 'Logo / silhouette (one colour)', 'રંગીન ફોટો': 'Colour photo', 'સ્ટોન સાઇઝ': 'Stone size',
  'આછું ↔ ઘેરું': 'Light ↔ dark', 'આછા ભાગ પર સ્ટોન મૂકો': 'Put stones on the light part', 'વધુમાં વધુ રંગ': 'Most colours', 'પાછળનો ભાગ કાઢો': 'Remove background', 'કેટલો ભાગ કાઢવો': 'How much to remove', 'લીસી કિનારી': 'Smooth edges',
  'મૂળ ફોટો': 'Original photo', 'સ્ટોન કેવા દેખાશે': 'How the stones will look', 'રદ કરો': 'Cancel', 'શીટમાં ઉમેરો': 'Add to sheet',
  'આ ફોટો ખૂલ્યો નહીં. JPG, PNG અથવા WebP ફોટો વાપરો.': 'This photo could not be opened. Use a JPG, PNG or WebP photo.', 'આ ફોટો ખૂલ્યો નહીં.': 'This photo could not be opened.',
  '{0} સ્ટોન, {1} × {2} mm': '{0} stones, {1} × {2} mm', 'શીટથી મોટું છે, પહોળાઈ ઘટાડો.': 'Bigger than the sheet, reduce the width.', 'કંઈ મળ્યું નહીં. ઉપરના સ્લાઇડર બદલી જુઓ.': 'Nothing found. Try moving the sliders above.',
  'ફોટા ઉપર માઉસથી દોરો. ફોટો DXF માં જશે નહીં.': 'Draw over the photo with the mouse. The photo will not go into the DXF.',
  // export
  'એક જ DXF (દરેક સાઇઝ અને રંગનું અલગ લેયર)': 'One DXF (a layer for each size and colour)', 'દરેક સાઇઝ અને રંગની અલગ DXF (ZIP માં)': 'A separate DXF for each size and colour (in a ZIP)', 'શીટની બોર્ડર પણ કાપો (અલગ શીટ એકસરખી ગોઠવવા)': 'Also cut the sheet border (to line up separate sheets)',
  'ડાઉનલોડ કરો': 'Download', 'પહેલાં કોઈ ડિઝાઇન ઉમેરો.': 'Add a design first.', '{0} સ્ટોન એકબીજાને અડે છે, ત્યાં શીટ ફાટી શકે.': '{0} stones touch each other; the sheet may tear there.',
  '{0} સ્ટોન શીટની બહાર છે.': '{0} stones are off the sheet.', 'કટ લાઇન શીટની બહાર જાય છે.': 'A cut line goes off the sheet.', '{0} છુપાવેલી ડિઝાઇન ફાઇલમાં નહીં આવે.': '{0} hidden designs will not be in the file.',
  '{0} સ્ટોન, {1} સાઇઝ/રંગ, {2} કટ લાઇન. શીટ {3} × {4} mm.': '{0} stones, {1} sizes/colours, {2} cut lines. Sheet {3} × {4} mm.', 'ફાઇલ Downloads માં આવી. કટર સોફ્ટવેરમાં યુનિટ mm રાખો.': 'The file is in Downloads. Set the unit to mm in your cutter software.',
  // garment
  'કપડા પર કેવું લાગશે': 'How it looks on a garment', 'કપડાનો રંગ': 'Garment colour', 'પોતાના કપડાનો ફોટો': 'Photo of your own garment', 'ટી-શર્ટ પર પાછા જાઓ': 'Back to the T-shirt', 'ડિઝાઇનનું કદ': 'Design size', 'ઉપર ↔ નીચે': 'Up ↔ down', 'ડાબે ↔ જમણે': 'Left ↔ right',
  'કપડા પર ડિઝાઇન': 'Design on the garment', 'બંધ કરો': 'Close', 'ફોટો સેવ કરો': 'Save picture', 'ફોટા પર કદ અંદાજે ગોઠવો.': 'On a photo, set the size by eye.', 'કદ 100 પર હોય ત્યારે M સાઇઝ ટી-શર્ટ સામે અંદાજે સાચું માપ.': 'At size 100 it is about true to scale on a size M T-shirt.',
  // work order
  'કામની શીટ અને ખર્ચ': 'Work order and cost', 'ગ્રાહક / કામનું નામ': 'Customer / job name', 'કેટલા પીસ': 'Pieces', 'વધારાના સ્ટોન %': 'Extra stones %', 'એક પીસની મજૂરી ₹': 'Labour per piece ₹', '1000 સ્ટોનનો ભાવ ₹': 'Price per 1000 stones ₹', 'પ્રિન્ટ / PDF': 'Print / PDF',
  'કુલ સ્ટોન: {0} · સ્ટોન ખર્ચ: {1} · મજૂરી: {2} · કુલ: {3} (પીસ દીઠ {4})': 'Stones: {0} · stone cost: {1} · labour: {2} · total: {3} ({4} per piece)',
  'એક પીસમાં': 'Per piece', 'કુલ જોઈશે': 'Needed in all', 'ખર્ચ': 'Cost',
  '{0} · {1} પીસ · ડિઝાઇન {2} × {3} mm · શીટ {4} × {5} mm': '{0} · {1} pieces · design {2} × {3} mm · sheet {4} × {5} mm', 'સ્ટોન {0} + મજૂરી {1} = કુલ {2}': 'Stones {0} + labour {1} = total {2}',
};

let LANG = 'gu';
try { if (localStorage.getItem('stone-lang') === 'en') LANG = 'en'; } catch (e) { /* keep Gujarati */ }

/** Text in the chosen language. Anything without a translation, such as a customer's name, is left as it is. */
function T(gu, ...args) {
  const s = LANG === 'en' && Object.prototype.hasOwnProperty.call(EN, gu) ? EN[gu] : gu;
  return args.length ? s.replace(/\{(\d)\}/g, (_, i) => args[i]) : s;
}

// The page itself is written in Gujarati; remember each piece so it can be switched both ways.
const pageText = [];
(() => {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    if (n.nodeType === 3) { if (/[\u0A80-\u0AFF]/.test(n.data) && !n.parentElement.closest('[data-notr], script')) pageText.push([n, 'data', n.data]); }
    else for (const a of ['placeholder', 'title', 'aria-label']) if (/[\u0A80-\u0AFF]/.test(n.getAttribute(a) || '')) pageText.push([n, a, n.getAttribute(a)]);
  }
})();
function translatePage() {
  for (const [n, key, gu] of pageText) {
    const s = gu.replace(gu.trim(), () => T(gu.trim()));
    if (key === 'data') n.data = s; else n.setAttribute(key, s);
  }
  document.documentElement.lang = LANG;
  document.title = T('સ્ટોન ડિઝાઇનર');
}
