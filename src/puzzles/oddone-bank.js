export const ODDONE_SETS = {
  fruit: { label: 'fruit', items: ['🍎 Apple', '🍌 Banana', '🍇 Grapes', '🍓 Strawberry', '🍊 Orange', '🍉 Watermelon'] },
  veg: { label: 'vegetables', items: ['🥕 Carrot', '🥦 Broccoli', '🥔 Potato', '🧅 Onion', '🥬 Lettuce'] },
  farm: { label: 'farm animals', items: ['🐄 Cow', '🐖 Pig', '🐑 Sheep', '🐴 Horse', '🐐 Goat'] },
  sea: { label: 'sea animals', items: ['🐟 Fish', '🐙 Octopus', '🦀 Crab', '🦈 Shark', '🦑 Squid', '🦞 Lobster'] },
  birds: { label: 'birds', items: ['🦉 Owl', '🦅 Eagle', '🦜 Parrot', '🦢 Swan', '🦩 Flamingo'] },
  insects: { label: 'insects', items: ['🐝 Bee', '🐜 Ant', '🦋 Butterfly', '🐞 Ladybug', '🦗 Cricket'] },
  vehicles: { label: 'vehicles', items: ['🚗 Car', '🚌 Bus', '🚂 Train', '✈️ Airplane', '🚲 Bicycle', '🚀 Rocket'] },
  instruments: { label: 'instruments', items: ['🎸 Guitar', '🎹 Piano', '🥁 Drum', '🎺 Trumpet', '🎻 Violin', '🎷 Saxophone'] },
  weather: { label: 'weather', items: ['☀️ Sun', '☁️ Cloud', '🌧️ Rain', '❄️ Snow', '⚡ Lightning'] },
  kitchen: { label: 'kitchen tools', items: ['🍴 Fork', '🥄 Spoon', '🔪 Knife', '🍳 Pan', '🥣 Bowl'] },
  balls: { label: 'sports balls', items: ['⚽ Soccer ball', '🏀 Basketball', '🏈 Football', '⚾ Baseball', '🎾 Tennis ball', '🏐 Volleyball'] },
  clothes: { label: 'clothes', items: ['👕 Shirt', '👖 Jeans', '🧦 Socks', '🧢 Cap', '👗 Dress', '🧣 Scarf'] },
  sweets: { label: 'sweet treats', items: ['🍰 Cake', '🍪 Cookie', '🍩 Donut', '🍫 Chocolate', '🍦 Ice cream', '🧁 Cupcake'] },
};

export const ODDONE_NEAR = [
  ['fruit', 'veg'],
  ['fruit', 'sweets'],
  ['veg', 'sweets'],
  ['farm', 'birds'],
  ['farm', 'insects'],
  ['sea', 'birds'],
  ['sea', 'insects'],
  ['birds', 'insects'],
  ['instruments', 'kitchen'],
  ['vehicles', 'balls'],
  ['clothes', 'kitchen'],
];

export const ODDONE_PROMPT = 'Which one does not belong?';
