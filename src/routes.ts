import { index, rootRoute, route } from '@tanstack/virtual-file-routes'

/** Every URL in the app and the file that handles it. */
export const routes = rootRoute('app/root.tsx', [
  index('features/home/home-page.tsx'),
  route('/song/$trackId/$start/$end', 'features/song/song-page.tsx'),
  route('/games/$code', 'features/game/edit-page.tsx'),
  route('/games/$code/play', 'features/play/play-page.tsx'),
])
