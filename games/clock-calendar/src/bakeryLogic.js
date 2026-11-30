// Pure question & scoring logic for Coco's Bakery across Grades 1, 2, and 3.
import { parseTime } from './clockMath.js';

export function computeBakeryStars(mistakes) {
  const m = Math.max(0, Math.floor(Number(mistakes) || 0));
  if (m === 0) return 3;
  if (m <= 2) return 2;
  return 1;
}

export function getBakeryQuestions(grade) {
  if (grade === 'grade2') {
    return [
      { type: 'bake', time: '4:30', prompt: 'Bake until\nhalf past 4!', minutes: parseTime('4:30') },
      { type: 'bake', time: '7:00', prompt: "Bake until\n7 o'clock!", minutes: parseTime('7:00') },
      { type: 'bake', time: '9:30', prompt: 'Bake until\nhalf past 9!', minutes: parseTime('9:30') },
      { type: 'bake', time: '1:30', prompt: 'Bake until\n1:30!', minutes: parseTime('1:30') },
      { type: 'bake', time: '6:00', prompt: "Bake until\n6 o'clock!", minutes: parseTime('6:00') },
    ];
  }

  if (grade === 'grade3') {
    return [
      {
        type: 'bake',
        time: '2:35',
        minutes: parseTime('2:35'),
        prompt: 'In at 2:15, bakes 20 mins.\nSet when it is ready!',
      },
      {
        type: 'durationChoice',
        prompt: 'In at 3:10, out at 3:40.\nHow many minutes did it bake?',
        choices: ['20 mins', '30 mins', '40 mins'],
        answer: '30 mins',
      },
      {
        type: 'bake',
        time: '5:15',
        minutes: parseTime('5:15'),
        prompt: 'In at 4:50, bakes 25 mins.\nSet when it is ready!',
      },
      {
        type: 'durationChoice',
        prompt: 'In at 6:25, out at 6:45.\nHow many minutes did it bake?',
        choices: ['15 mins', '20 mins', '25 mins'],
        answer: '20 mins',
      },
      {
        type: 'bake',
        time: '8:10',
        minutes: parseTime('8:10'),
        prompt: 'In at 7:35, bakes 35 mins.\nSet when it is ready!',
      },
    ];
  }

  // Grade 1: o'clock times
  return [
    { type: 'bake', time: '5:00', prompt: "Bake until\n5 o'clock!", minutes: parseTime('5:00') },
    { type: 'bake', time: '2:00', prompt: "Bake until\n2 o'clock!", minutes: parseTime('2:00') },
    { type: 'bake', time: '8:00', prompt: "Bake until\n8 o'clock!", minutes: parseTime('8:00') },
    { type: 'bake', time: '11:00', prompt: "Bake until\n11 o'clock!", minutes: parseTime('11:00') },
    { type: 'bake', time: '3:00', prompt: "Bake until\n3 o'clock!", minutes: parseTime('3:00') },
  ];
}
