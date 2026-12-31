// The steps of the story, in the order a visitor should see them.
export const STEPS = [
  { id: 'problem', path: '/problem', name: 'Problem' },
  { id: 'stage1', path: '/stage1', name: 'Junction' },
  { id: 'stage2', path: '/stage2', name: 'Highway' },
  { id: 'ambulance', path: '/ambulance', name: 'Ambulance' },
  { id: 'analytics', path: '/analytics', name: 'Results' },
];

export const nextStep = (id) => STEPS[STEPS.findIndex((step) => step.id === id) + 1];
