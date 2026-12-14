import type { Category } from './types'

// Free stock footage and stills from Mixkit (https://mixkit.co, Mixkit Free License).
// Every clip below was checked to resolve before it was added.

const MIXKIT = 'https://assets.mixkit.co/videos'

export interface Clip {
  id: number
  title: string
}

export const clipVideo = (c: Clip, quality: 360 | 720 = 720) => `${MIXKIT}/${c.id}/${c.id}-${quality}.mp4`
export const clipPoster = (c: Clip, quality: 360 | 720 = 720) => `${MIXKIT}/${c.id}/${c.id}-thumb-${quality}-0.jpg`

export const HERO_CLIP: Clip = { id: 48712, title: 'Co-workers sharing ideas during a workshop' }

export const PAGE_CLIPS = {
  marketplace: { id: 23232, title: 'Students helping each other in the computer room' },
  sessions: { id: 8814, title: 'Teenage students share ideas with a teacher' },
  wallet: { id: 4794, title: 'Students in a cafeteria discussing an assignment' },
  mentor: { id: 45444, title: 'A potter slowly carves a vase of clay' },
} satisfies Record<string, Clip>

export const CATEGORY_CLIPS: Record<Category, Clip> = {
  Programming: { id: 1728, title: 'Software developer working on code' },
  'Web Development': { id: 29996, title: 'Engineer programming on a pair of computers' },
  'UI/UX Design': { id: 29997, title: 'Designer shaping a 3D model on screen' },
  'Graphic Design': { id: 51016, title: 'Painter mixing colours' },
  'Data Science': { id: 50114, title: 'Teacher pointing at a chart' },
  Marketing: { id: 45957, title: 'Presenting to colleagues' },
  Business: { id: 4809, title: 'Business people in a meeting' },
  Photography: { id: 50551, title: 'Raising a professional camera' },
  'Language Learning': { id: 49155, title: 'Young English teacher conducting a class' },
  Communication: { id: 4788, title: 'Young people talking about their presentation' },
  Music: { id: 44161, title: 'Musician playing a Spanish guitar' },
  Productivity: { id: 1781, title: 'Typing on a laptop, close up' },
}
