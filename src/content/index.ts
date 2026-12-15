export { ABOUT } from './about';
export { OUTPUTS } from './outputs';
export { DATASETS } from './data-section';
export { RELATED } from './related';
export { FUNDING } from './funding';
export { NEWS } from './news';
export { INVESTIGATORS, ASSISTANTS } from './team';
export { ICONS } from './icons';
export type * from './types';

/** One chapter per building. `id` is the address (#read/<id>, #city/<id>); `building` is the 3D model it frames. */
export const CHAPTERS = [
  { id: 'about', note: 'start here', building: 'pavilion', label: 'About', place: 'Park Pavilion', blurb: 'The idea behind the index: how a park looks, cools and is loved.' },
  { id: 'outputs', note: 'papers and talks', building: 'library', label: 'Outputs', place: 'Reading House', blurb: 'Papers, conference contributions and works in progress.' },
  { id: 'data', note: 'instruments, mostly', building: 'observatory', label: 'Data', place: 'Sensor Station', blurb: 'Survey instruments and street-view derived indicators.' },
  { id: 'related', note: 'campus pilot, 2015 to 2025', building: 'hall', label: 'Related', place: 'Joglo Pavilion', blurb: 'The Universitas Indonesia greenness pilot, 2015 to 2025.' },
  { id: 'funding', note: 'one grant', building: 'treasury', label: 'Funding', place: 'Park Office', blurb: 'The grant supporting the project.' },
  { id: 'news', note: 'pinned this week', building: 'noticeboard', label: 'News', place: 'Notice Board', blurb: 'Announcements, talks and new papers.' },
  { id: 'team', note: 'who is who', building: 'glasshouse', label: 'Team', place: 'Nursery Glasshouse', blurb: 'The investigators and research assistants.' },
] as const;
export type ChapterId = (typeof CHAPTERS)[number]['id'];
export type BuildingId = (typeof CHAPTERS)[number]['building'];
