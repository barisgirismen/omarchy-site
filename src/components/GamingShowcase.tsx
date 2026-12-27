import { t, localizedHref } from '@/i18n/site'
import { SectionActions, SectionHeading } from '@/components/SectionHeading'
import { RAIL_LEAD, RailArrows, RailBar, useRail } from '@/components/Rail'
import { ArrowRightIcon } from '@/components/icons'
import { cn } from '@/lib/utils'

const games = [
  {
    name: 'Steam',
    image: 'gaming-steam.webp',
    alt: t('Steam showing its game store on Omarchy'),
    description: t(
      'Your PC gaming library, right at home on Linux. Steam and Proton bring a huge world of modern games to Omarchy.',
    ),
  },
  {
    name: 'Fortnite',
    image: 'gaming-fortnite.webp',
    alt: t('Fortnite’s Battle Royale lobby on Omarchy'),
    description: t(
      'Fortnite is here. Install Epic’s Linux launcher from the Omarchy gaming menu, set up Secure Boot, and jump into Battle Royale.',
    ),
  },
  {
    name: 'Minecraft',
    image: 'gaming-minecraft.webp',
    alt: t('Minecraft running on Omarchy'),
    description: t(
      'Build, explore, and make a world of your own. Install Minecraft straight from the Omarchy gaming menu and let your imagination run.',
    ),
  },
  {
    name: 'Battle.net',
    image: 'gaming-starcraft.webp',
    alt: t('StarCraft running through Battle.net on Omarchy'),
    description: t(
      'Diablo, StarCraft, and World of Warcraft, running under GE-Proton. Install them directly through Battle.net. No Steam needed.',
    ),
  },
  {
    name: 'RetroArch',
    image: 'gaming-retroarch.webp',
    alt: t('A classic arcade game running with RetroArch’s CRT shader'),
    description: t(
      'Revisit the classics with a collection of emulator cores and the beautiful CRT Royale shader, already configured for that retro look.',
    ),
  },
  {
    name: 'GeForce NOW',
    image: 'gaming-geforce-now.webp',
    alt: t('The NVIDIA GeForce NOW game library on Omarchy'),
    description: t(
      'Play games that don’t run locally on Linux, streamed straight from NVIDIA’s cloud.',
    ),
  },
  {
    name: 'Xbox Cloud Gaming',
    image: 'gaming-xbox-cloud.webp',
    alt: t('The Xbox Cloud Gaming library on Omarchy'),
    description: t(
      'Stream Game Pass from a web app that launches in a blink and plays beautifully at 1080p.',
    ),
  },
]

export function GamingShowcase() {
  const rail = useRail<HTMLUListElement>({
    count: games.length,
    align: 'start',
    loop: true,
  })
  const action = (
    <a
      href={localizedHref('/manual/gaming/')}
      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 py-2 text-sm font-medium whitespace-nowrap text-text underline decoration-current underline-offset-4 transition-colors duration-150 hover:text-brand hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring [&_svg]:size-5 [&_svg]:shrink-0"
    >
      {t('Explore gaming')}
      <ArrowRightIcon className="rtl:-scale-x-100" aria-hidden="true" />
    </a>
  )

  const arrows = (
    <RailArrows
      rail={rail}
      previous={t('Previous games')}
      next={t('Next games')}
    />
  )
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          anchor="gaming"
          title={t('A whole world of gaming')}
          description={t(
            'Gaming is ready to go from the start. Graphics drivers and configuration, including NVIDIA on supported hardware, are taken care of during installation.',
          )}
          action={
            <div className="flex flex-col items-end gap-3">
              {action}
              {arrows}
            </div>
          }
        />
      </div>

      <ul
        ref={rail.scroller}
        {...rail.scrollerProps}
        aria-label={t('Games on Omarchy')}
        className={cn(
          'rail-bare rail-column mt-6 lg:mt-10 flex cursor-grab snap-x snap-mandatory gap-(--rail-gap) overflow-x-auto select-none [--rail-card:85%] [--rail-gap:1.5rem] active:cursor-grabbing motion-reduce:scroll-auto sm:[--rail-card:calc((100%_-_1.5rem)/2)] lg:[--rail-card:calc((100%_-_4rem)/3)] lg:[--rail-gap:2rem]',
          RAIL_LEAD,
        )}
      >
        {rail.slides(games).map(({ item: game, at, clone }) => (
          <li
            key={at}
            aria-hidden={clone || undefined}
            className={cn(
              'w-(--rail-card) shrink-0 snap-start',
              rail.lighting(at, 1, 2, 3),
            )}
            onClick={() => rail.reveal(at)}
          >
            <img
              src={`/manual/images/${game.image}`}
              alt={game.alt}
              width={1600}
              height={1000}
              loading={rail.near ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              className="aspect-16/10 w-full object-cover"
            />
            <h3 className="mt-4 text-lg font-medium tracking-tight text-text">
              {game.name}
            </h3>
            <p className="mt-2 text-[15px] leading-relaxed text-text-secondary [text-wrap:pretty]">
              {game.description}
            </p>
          </li>
        ))}
      </ul>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <RailBar rail={rail} />
        <p className="mt-6 text-[15px] leading-relaxed text-text-secondary">
          {t('Also available:')}{' '}
          {[
            ['Epic Games', 'epic-games'],
            ['Lutris', 'lutris-windows-games'],
            ['Heroic', 'heroic-launcher'],
            ['Moonlight', 'moonlight-game-streaming-from-a-pc'],
          ].map(([name, section], index, list) => (
            <span key={section}>
              {index > 0 && (index === list.length - 1 ? t(', and ') : ', ')}
              <a
                href={localizedHref(`/manual/gaming/#${section}`)}
                className="whitespace-nowrap underline decoration-border-strong underline-offset-4 hover:text-brand hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {name}
              </a>
            </span>
          ))}
          .
        </p>
        <SectionActions>{action}</SectionActions>
      </div>
    </>
  )
}
