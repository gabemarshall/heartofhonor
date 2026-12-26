// What the How to Play pages say. Rows of three are a table; a lone string is a line in the middle.

export const HELP = [
  {
    name: 'Keyboard', device: 'keys',
    lines: [
      ['', 'Red', 'Blue'],
      ['Move', 'A  D', 'Left  Right'],
      ['Sprint', 'A A  or  D D', 'tap twice'],
      ['Spear height', 'W  S', 'Up  Down'],
      ['Thrust', 'C', 'M'],
      ['Dodge', 'V', 'N'],
      ['Throw', 'hold W, then C', 'hold Up, then M'],
      ['Hype the crowd', 'F', '.'],
      'P  pause    0  sound    J  a friend joins in',
    ],
  },
  {
    name: 'Gamepad', device: 'pad',
    lines: [
      ['Move', 'stick or d-pad'],
      ['Sprint', 'tap twice'],
      ['Spear height', 'up  down'],
      ['Thrust', 'A  or  X'],
      ['Dodge', 'B  or  Y'],
      ['Throw', 'hold up, then thrust'],
      ['Hype the crowd', 'left shoulder'],
      ['Pause', 'Start'],
      'A second player joins in with Start on their own pad.',
    ],
  },
  {
    name: 'Touch', device: 'touch',
    lines: [
      ['Move', 'drag your left thumb'],
      ['Sprint', 'a quick flick'],
      ['Spear height', 'push up or down'],
      ['Throw', 'hold up, then THRUST'],
      ['Hype the crowd', 'the small ! button'],
      '',
      'Put your thumb down anywhere on the left.',
      'One push moves the spear one step.',
    ],
  },
  {
    name: 'Fighting',
    lines: [
      'High kills. Mid bleeds. Low cripples.',
      'First to three rounds.',
      '',
      'Match their height to block.',
      'Match it late to parry, and strike back.',
      'Walk in together to bind, then hammer thrust.',
      '',
      'Every swing makes your heart race.',
      'Race it too hard and you are winded.',
    ],
  },
];
