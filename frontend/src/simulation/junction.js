// The roads and choices of each simulation. `spoken` is the name inside a sentence.

export const ROADS = [
  { name: 'North-South', spoken: 'North-South', directions: ['north', 'south'] },
  { name: 'East-West', spoken: 'East-West', directions: ['east', 'west'] },
];

export const HIGHWAY_ROADS = [
  { name: 'Highway', spoken: 'the highway', directions: ['highway_east', 'highway_west'] },
  { name: 'Service road', spoken: 'the service road', directions: ['service_north', 'service_south'] },
];

// The same amounts of traffic as in the published results (vehicles per second and lane)
export const AMOUNTS = [
  { value: 0.05, label: 'Light' },
  { value: 0.1, label: 'Normal' },
  { value: 0.15, label: 'Heavy' },
];

export const HIGHWAY_AMOUNTS = [
  { value: 0.1, label: 'Light' },
  { value: 0.15, label: 'Normal' },
  { value: 0.2, label: 'Heavy' },
];
