/**
 * The typefaces a novel is set in, for the reader's frame: Licht (the serif) and Licht Sans, each
 * in its regular, italic, semibold (headings) and bold cuts. The frame is a document of its own, so
 * the app's @font-face rules don't reach it; these are declared in it, from the app's own origin
 * (the server's CSP takes fonts from 'self').
 */
import serifRegular from 'licht/files/LichtSerif-Regular.woff2?url'
import serifItalic from 'licht/files/LichtSerif-Italic.woff2?url'
import serifSemiBold from 'licht/files/LichtSerif-SemiBold.woff2?url'
import serifSemiBoldItalic from 'licht/files/LichtSerif-SemiBoldItalic.woff2?url'
import serifBold from 'licht/files/LichtSerif-Bold.woff2?url'
import serifBoldItalic from 'licht/files/LichtSerif-BoldItalic.woff2?url'
import sansRegular from 'licht/files/LichtSans-Regular.woff2?url'
import sansItalic from 'licht/files/LichtSans-Italic.woff2?url'
import sansSemiBold from 'licht/files/LichtSans-SemiBold.woff2?url'
import sansSemiBoldItalic from 'licht/files/LichtSans-SemiBoldItalic.woff2?url'
import sansBold from 'licht/files/LichtSans-Bold.woff2?url'
import sansBoldItalic from 'licht/files/LichtSans-BoldItalic.woff2?url'

/** The families as the frame's CSS names them, each with fallbacks of the same kind. */
export const BOOK_SERIF = "'OP Licht', Georgia, serif"
export const BOOK_SANS = "'OP Licht Sans', system-ui, sans-serif"

const faces: Array<
  [family: string, url: string, weight: number, italic: boolean]
> = [
  ['OP Licht', serifRegular, 400, false],
  ['OP Licht', serifItalic, 400, true],
  ['OP Licht', serifSemiBold, 600, false],
  ['OP Licht', serifSemiBoldItalic, 600, true],
  ['OP Licht', serifBold, 700, false],
  ['OP Licht', serifBoldItalic, 700, true],
  ['OP Licht Sans', sansRegular, 400, false],
  ['OP Licht Sans', sansItalic, 400, true],
  ['OP Licht Sans', sansSemiBold, 600, false],
  ['OP Licht Sans', sansSemiBoldItalic, 600, true],
  ['OP Licht Sans', sansBold, 700, false],
  ['OP Licht Sans', sansBoldItalic, 700, true],
]

/** @font-face rules for the frame. A face is fetched only when text in it is set. */
export const BOOK_FONT_FACES = faces
  .map(
    ([family, url, weight, italic]) =>
      `@font-face { font-family: '${family}'; src: url("${url}") format("woff2"); font-weight: ${weight}; font-style: ${italic ? 'italic' : 'normal'}; font-display: block; }`,
  )
  .join('\n')
