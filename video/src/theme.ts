import { loadFont as loadFraunces } from '@remotion/google-fonts/Fraunces'
import { loadFont as loadManrope } from '@remotion/google-fonts/Manrope'
import { Easing } from 'remotion'

/** The app's own colours (src/styles/index.css, light theme) and fonts. */
export const c = {
  paper: '#f7f3ec',
  surface: '#fffdf8',
  ink: '#1c1a17',
  muted: '#786f64',
  line: '#e7e0d3',
  brand50: '#f3eee5',
  brand100: '#ece5d8',
  brand200: '#ded4c3',
  brand300: '#c3b6a1',
  brand400: '#9c8f7b',
  brand500: '#2b2723',
  brand700: '#4e463c',
  onBrand: '#fffdf8',
}

export const display = loadFraunces('normal', { weights: ['400', '500', '600'], subsets: ['latin'] }).fontFamily
export const sans = loadManrope('normal', { weights: ['400', '500', '600', '700', '800'], subsets: ['latin'] }).fontFamily

export const TOOTH_PATH =
  'M20 30C20 12 38 8 50 16C62 8 80 12 80 30C80 48 74 58 72 72C70 90 66 108 60 108C54 108 54 86 50 80C46 86 46 108 40 108C34 108 30 90 28 72C26 58 20 48 20 30Z'

export const FPS = 30
/** the app's motion curves */
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1)
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1)
export const softShadow = '0 1px 2px rgb(31 26 27 / 0.04), 0 8px 24px -12px rgb(31 26 27 / 0.12)'
export const liftShadow = '0 2px 4px rgb(31 26 27 / 0.05), 0 18px 40px -16px rgb(31 26 27 / 0.22)'
