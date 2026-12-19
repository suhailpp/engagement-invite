// All the words live here. Colours are in theme.js, positions in layout.js.
export const CONFIG = {
  // Shown in the photo frame on the table. Use \n for a new line.
  message: 'How to tell\neveryone\nwithout telling\neveryone',
  messageFont: '400 38px "Gloria Hallelujah"', // handwritten; any font in css/fonts.css works

  invitation: {
    eyebrow: 'Together with their families',
    // The card itself shows the artwork below; these words are used for the
    // card's back and for the simple fallback card on very old phones.
    artwork: { front: 'art/invitation-front.webp', paper: '#F7F7F7' }, // back + edges match the card's paper
    name1: 'Suhail',
    name2: 'Sumaiya',
    headline: 'are getting engaged, InshaAllah',
    date: '2027-01-17', // YYYY-MM-DD, also shown on the desk calendar
    dateLine: '17.01.27',
    timeLine: '',
    venue: 'CMA Mahal Banquet Hall',
    city: 'Fraser Town, Bengaluru',
  },
};
