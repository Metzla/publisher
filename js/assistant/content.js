/*
 * PaperJam Publisher 2005 : the words of Flip. Tips must be true for THIS app.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});

  PJ.flipTips = [
    'Press Ctrl+D to duplicate what you selected. One star is nice. Nine stars is a border.',
    'Press Ctrl+] to make text bigger and Ctrl+[ to make it smaller.',
    'Hold Shift while you rotate an object. It turns in neat steps of 15 degrees.',
    'The arrow keys nudge an object one tiny step. Hold Shift for a bigger step.',
    'Right click an object to see a menu of things you can do with it.',
    'Double click a text box to change the words inside.',
    'Double click a WordJam headline to change what it says.',
    'Fill Effects has gradients, presets, and patterns. A plain fill is only the beginning.',
    'Want Border Art around the whole page? Click an empty spot first so nothing is selected, then open Border Art.',
    'Select a text box before you open Border Art, and the border goes around only that box.',
    'WordJam stretches to fill its box. Pull a side handle and the letters stretch too.',
    'Select a WordJam headline and open the WordJam gallery again to try a new style. Your words stay.',
    'WordJam shapes can bend your headline into an arch or a wave.',
    'Ctrl+Z undoes a mistake. It remembers your last 100 changes, so be brave.',
    'Undid too much? Ctrl+Y puts it back.',
    'Ctrl+A selects everything on the page.',
    'Press Escape to deselect. It is like letting go.',
    'Ctrl+B is bold, Ctrl+I is italic, and Ctrl+U is underline. All three at once is a lifestyle.',
    'Ctrl+E centers text in its box. Ctrl+L goes left and Ctrl+R goes right.',
    'Ctrl+J justifies text, so both edges line up. Very newspaper.',
    'Select one object and choose Arrange, Align, Align Center. It lines up with the middle of the page.',
    'Select two or more objects, then use the Align commands to line them up with each other.',
    'Clip art hiding your words? Use Arrange, Order, Send to Back.',
    'An object went missing? It may be behind something big. Try Bring to Front.',
    'Clip Art has a search box. Try words like "star", "dog", or "pizza".',
    'Flip Horizontal turns clip art around so it looks at your headline. I was not named after it. Probably.',
    'Your page saves itself in this browser. No disk needed. I try not to take it personally.',
    'File, Print sends your page to a real printer. Check that it has paper first.',
    'File, Save as Picture turns your page into a PNG picture you can send to a friend.',
    'A PDF looks the same on every computer. Use File, Save as PDF if you will print somewhere else.',
    'A headline looks best much bigger than the rest of the text. Try 48 points or more.',
    'Two or three fonts on a page is usually plenty. Usually.',
    'Yellow text on white paper is hard to read. Yellow text on dark blue looks great.',
    'Leave some empty space around important words. It helps people find them.',
    'Step back and squint at your page. The thing you still see is your headline. Is it the right one?',
    'A shadow helps a headline stand out from a busy background.',
    'Ctrl+C copies and Ctrl+V pastes. Each paste lands a little lower, so you can see it.',
    'Rotate Right 90 turns an object a quarter turn. Four clicks and you are back where you began.',
    'Format, Page Background fills the whole page with a color, a gradient, or a pattern.',
    'Page Setup has sizes for signs, cards, postcards, and long banners.',
    'AutoShapes can hold text. A starburst that says "FREE!" is a classic for a reason.',
    'Press Ctrl+Shift+L to see the whole page at once.'
  ];

  // [question, answer]
  PJ.flipJokes = [
    ['Why did the printer join the band?', 'It loved to jam.'],
    ['Why was the computer cold?', 'Somebody left its windows open.'],
    ['What is a computer\'s favorite snack?', 'Chips. One byte at a time.'],
    ['Why did the floppy disk go to school?', 'To get a little more memory.'],
    ['What did the paper say to the pencil?', 'You have a good point.'],
    ['Why was the font sent to the principal?', 'It was too bold.'],
    ['Why did the text box bring a jacket?', 'It was sitting next to a cool gradient.'],
    ['What do you call a mouse that never clicks?', 'A very good listener.'],
    ['Why did the ink cartridge cry?', 'It was feeling blue. And cyan. And magenta.'],
    ['What is a printer\'s least favorite food?', 'Toast with jam.'],
    ['Why did the keyboard get an A?', 'It had all the right keys.'],
    ['How does a page say goodbye?', 'It waves, then it folds.'],
    ['Why is the space bar never lonely?', 'Everyone gives it some space. That is its whole job.'],
    ['What did one border say to the other border?', 'Meet you at the corner.'],
    ['Why did the clip art star get detention?', 'It would not stop acting out.'],
    ['Why do designers love elevators?', 'Everything is perfectly aligned.'],
    ['What kind of shoes does a computer wear?', 'Reboots.'],
    ['Why did the headline go to the gym?', 'It wanted to be 72 points of muscle.'],
    ['What did the scanner say to the photo?', 'I can see right through you.'],
    ['Why was the italic letter late?', 'It kept leaning on things.'],
    ['What do you get when you cross a printer with a frog?', 'A paper hop.'],
    ['Why did the eraser quit?', 'It was rubbed the wrong way.'],
    ['How many pages does it take to test a printer?', 'One more than you have.'],
    ['What did the monitor say after a long day?', 'I need a screen saver.'],
    ['Why did the gradient win the race?', 'It started slow and finished bright.'],
    ['Where do bad drawings go?', 'To the recycle bin. Then they come back as better drawings.']
  ];
})();
