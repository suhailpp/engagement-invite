// All the words live here. Colours are in theme.js, positions in layout.js.
export const CONFIG = {
  // Shown in the photo frame on the table. Use \n for a new line.
  message: 'How to tell\neveryone\nwithout telling\neveryone',
  messageFont: '400 38px "Gloria Hallelujah"', // handwritten; any font in css/fonts.css works

  invitation: {
    eyebrow: 'Together with their families',
    // The card itself shows the artwork below; these words are used for the
    // card's back and for the simple fallback card on very old phones.
    // front: quick-loading version · frontHD: full-detail version, swapped in after the scene appears
    artwork: { front: 'art/invitation-front.webp', frontHD: 'art/invitation-front-hd.webp', paper: '#F7F7F7' },

    // Tappable venue on the card: a subtle blinking dotted underline under the venue lines.
    // Paste your Google Maps share link into `url`. Positions are fractions of the artwork
    // (x: 0 = left … 1 = right, y: 0 = top … 1 = bottom), measured from the current art.
    venueLink: {
      url: 'https://www.google.com/maps/search/?api=1&query=CMA+Mahal+Banquet+Hall+Fraser+Town+Bengaluru',
      color: '#3D33D8',
      underlines: [
        { x0: 0.30, x1: 0.70, y: 0.752 },   // under "at CMA Mahal Banquet Hall,"
        { x0: 0.33, x1: 0.67, y: 0.784 },   // under "Fraser Town, Bengaluru"
      ],
      tapArea: { x0: 0.26, x1: 0.74, y0: 0.71, y1: 0.80 },
    },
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
