import { t } from '@/i18n/site'
import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { HeroShader } from '@/components/HeroShader'
import { NotFoundWordmark } from '@/components/Brand'
import { ArrowLeftIcon } from '@/components/icons'
import {
  NOT_FOUND_HEIGHT,
  NOT_FOUND_ROWS,
  NOT_FOUND_WIDTH,
} from '@/data/not-found-bitmap'
import { WORDMARK_HEIGHT } from '@/data/wordmark-bitmap'
import { Button } from '@/components/ui/button'
import { useTopLink } from '@/lib/hash-scroll'
import { bitmapMask, pixelFitScript } from '@/lib/pixel-grid'

const GLYPH = {
  rows: NOT_FOUND_ROWS,
  width: NOT_FOUND_WIDTH,
  height: NOT_FOUND_HEIGHT,
}

/** The server-drawn word, cell for cell what the canvas paints over it. */
const NOT_FOUND_MASK = bitmapMask(NOT_FOUND_ROWS)

export function NotFoundHero() {
  const navigate = useNavigate()
  const [painted, setPainted] = useState(false)
  const home = useTopLink()

  return (
    <main>
      <section
        data-hero-sentinel
        // The bottom line is over the field, as on the home page's hero.
        className="pixel-container relative -mt-(--nav-h) flex min-h-svh flex-col overflow-clip pt-(--nav-h) select-none [-webkit-touch-callout:none] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border-subtle"
        style={{ background: 'var(--t-field-bg)' }}
        // pixelFitScript sizes this and the column below before hydration.
        suppressHydrationWarning
      >
        <HeroShader
          glyph={GLYPH}
          onPainted={() => setPainted(true)}
          onGlyphPress={() => void navigate({ to: '/' })}
        />

        {/* The bar's ground over the hero (see HeroNavGhost in SiteHeader). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] hidden md:block"
        >
          <div data-nav-under className="sticky top-0 h-(--nav-h)" />
        </div>

        <div
          data-pixel-column
          suppressHydrationWarning
          className="pointer-events-none relative flex flex-1 flex-col items-center px-6"
        >
          <div className="flex-[0.5]" />
          <div
            className="flex w-full items-center justify-center"
            style={{ height: `calc(var(--pxr) * ${WORDMARK_HEIGHT})` }}
          >
            <div
              className="not-found-cells shrink-0"
              style={
                {
                  '--cols': NOT_FOUND_WIDTH,
                  width: `calc(var(--nfc) * ${NOT_FOUND_WIDTH})`,
                  height: `calc(var(--nfr) * ${NOT_FOUND_HEIGHT})`,
                } as React.CSSProperties
              }
            >
              <NotFoundWordmark
                data-hero-wordmark
                data-hero-cells={`${NOT_FOUND_WIDTH} ${NOT_FOUND_HEIGHT}`}
                label={t('Not found')}
                mask={NOT_FOUND_MASK}
                className={
                  'size-full text-[color:var(--t-field-lit)]' +
                  (painted ? ' invisible' : '')
                }
              />
            </div>
          </div>

          <div
            data-hero-quiet
            className="pointer-events-auto mt-12 flex w-full max-w-2xl flex-col items-center text-center lg:mt-[calc(var(--pxr)*5)]"
          >
            <h1
              style={{ fontFamily: 'var(--font-mono)' }}
              className="text-2xl font-medium tracking-tight text-text [text-wrap:balance] sm:text-3xl"
            >
              <span className="sr-only">404: </span>
              {t('There is nothing at this address.')}
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
              <span className="block [text-wrap:balance]">
                {t('The link may be old,')}
              </span>
              <span className="block [text-wrap:balance]">
                {t('or the page may have moved.')}
              </span>
            </p>
            {/* A real control, because the word above is a canvas: keyboards
              and anything without JavaScript need a way out of here too. */}
            <div className="mt-9 flex w-full max-w-xs flex-col items-stretch sm:w-auto sm:max-w-none">
              <Button
                size="lg"
                variant="outline"
                className="h-10 pr-4 has-data-[icon=inline-start]:pl-3"
                nativeButton={false}
                onClick={home}
                render={<Link to="/" />}
              >
                <ArrowLeftIcon
                  data-icon="inline-start"
                  className="rtl:-scale-x-100"
                />
                {t('Back to Omarchy')}
              </Button>
            </div>
          </div>
          <div className="flex-1" />
        </div>
        {/* Places the column on the grid before first paint. */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: pixelFitScript }}
        />
      </section>
    </main>
  )
}
