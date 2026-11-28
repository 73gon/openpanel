import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Avatar,
  Button,
  Card,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Form,
  FormActions,
  Heading,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Skeleton,
  Section,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Switch,
  ToggleGroup,
  ToggleGroupItem,
  toast,
  useTheme,
  ColorSwatch,
} from '@zonsh/ui'
import {
  ChartPieIcon,
  CheckIcon,
  ChevronRightIcon,
  DownloadIcon,
  GridIcon,
  ListIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  ServerIcon,
  SunIcon,
} from 'licht-icons/react'
import { type SectionVisibility, defaultSections } from '@/lib/types'
import {
  ApiError,
  changePassword,
  fetchMySessions,
  fetchPreferences,
  logout,
  revokeMyOtherSessions,
  revokeMySession,
  updatePreferences,
  type SessionInfo,
} from '@/lib/api'
import { useAppStore } from '@/lib/store'
import { AVAILABLE_LOCALES } from '@/lib/i18n'
import { queryKeys } from '@/lib/query'
import {
  useLibraryGrouping,
  type LibraryGrouping,
} from '@/lib/library-grouping'
import {
  useReaderPrefs,
  type FitMode,
  type ReadDirection,
  type ReadMode,
} from '@/lib/reader-store'
import { cn, countLabel } from '@/lib/utils'
import { Page } from '@/components/page'
import { PageHeader } from '@/components/page-header'
import { SessionRow } from '@/components/session-row'
import { ACCENTS, type AccentId } from '@/theme/theme'
import { useAccent } from '@/theme/use-accent'
import { usePWA } from '@/lib/use-pwa'
import { SettingRow } from '@/components/setting-row'

/** Settings are read one after another: the library's section spacing is for long pages. */
const SECTION = 'py-10 md:py-12 [&_[data-slot=section-label]]:mb-6'

const HOME_SECTIONS: {
  key: keyof SectionVisibility
  title: string
  description: string
}[] = [
  {
    key: 'continueReading',
    title: 'Continue reading',
    description:
      'The book you read last at the top, with the others beside it.',
  },
  {
    key: 'recentlyAdded',
    title: 'Recently added',
    description: 'Series that arrived in your library.',
  },
  {
    key: 'recentlyUpdated',
    title: 'Recently updated',
    description: 'Series with new volumes or chapters.',
  },
]

export function AccountSettings() {
  const user = useAppStore((s) => s.user)!
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { theme, setTheme, resolvedTheme } = useTheme()
  const { accent, setAccent } = useAccent()
  const { isPWA } = usePWA()
  const locale = useAppStore((s) => s.locale)
  const setLocale = useAppStore((s) => s.setLocale)
  const chapterViewMode = useAppStore((s) => s.chapterViewMode)
  const volumeViewMode = useAppStore((s) => s.volumeViewMode)
  const setChapterViewMode = useAppStore((s) => s.setChapterViewMode)
  const setVolumeViewMode = useAppStore((s) => s.setVolumeViewMode)
  const {
    readMode,
    fitMode,
    direction,
    keepScreenOn,
    setReadMode,
    setFitMode,
    setDirection,
    setKeepScreenOn,
  } = useReaderPrefs()

  // Section visibility for the home page
  const [sections, setSections] = useState<SectionVisibility>(defaultSections)
  useEffect(() => {
    fetchPreferences()
      .then((prefs) => {
        if (prefs.homeSections && typeof prefs.homeSections === 'object') {
          setSections({
            ...defaultSections,
            ...(prefs.homeSections as Partial<SectionVisibility>),
          })
        }
      })
      .catch(() => {})
  }, [])

  // Story groups in the library: one poster each, or every part
  const grouping = useLibraryGrouping()
  const setGrouping = (value: LibraryGrouping) => {
    queryClient.setQueryData(queryKeys.libraryGrouping(), value)
    updatePreferences({ libraryGrouping: value })
      .then(() => queryClient.invalidateQueries({ queryKey: ['allSeries'] }))
      .catch((e: Error) => {
        queryClient.setQueryData(queryKeys.libraryGrouping(), grouping)
        toast.error("The library setting wasn't saved.", {
          description: e.message,
        })
      })
  }

  const setSection = (key: keyof SectionVisibility, on: boolean) => {
    const updated = { ...sections, [key]: on }
    setSections(updated)
    updatePreferences({ homeSections: updated })
      .then(() =>
        queryClient.invalidateQueries({ queryKey: queryKeys.preferences() }),
      )
      .catch((e: Error) => {
        setSections(sections)
        toast.error("The home page setting wasn't saved.", {
          description: e.message,
        })
      })
  }

  const signOut = async () => {
    await logout()
    navigate({ to: '/profiles' })
  }

  return (
    <Page>
      <div className="max-w-3xl">
        <PageHeader
          eyebrow="Account"
          title="Settings"
          actions={
            <Button variant="secondary" onClick={signOut}>
              <LogOutIcon />
              Sign out
            </Button>
          }
        />

        <Section label="Profile" className={cn('mt-10', SECTION)}>
          <div className="flex flex-wrap items-center gap-6">
            <Avatar size="xl" name={user.name} />
            <div className="min-w-0 flex-1">
              <Heading level={4} as="p" className="truncate">
                {user.name}
              </Heading>
              <p className="mt-1 mb-0 font-mono text-[12px] text-muted-foreground">
                {user.is_admin ? 'Administrator' : 'Reader'}
              </p>
            </div>
          </div>
          {/* Hairline rows, as every other list in Settings. */}
          <ItemGroup className="mt-8 gap-0 divide-y divide-border/60 border-t border-border/60">
            <Item render={<Link to="/stats" />} className="px-0">
              <ItemMedia variant="icon">
                <ChartPieIcon />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Reading statistics</ItemTitle>
                <ItemDescription>
                  Pages, streaks and what you read most.
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </ItemActions>
            </Item>
            {isPWA && (
              <Item
                render={<Link to="/downloads" />}
                className="px-0 md:hidden"
              >
                <ItemMedia variant="icon">
                  <DownloadIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Downloads</ItemTitle>
                  <ItemDescription>
                    Books saved on this device, to read without a connection.
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                </ItemActions>
              </Item>
            )}
            {user.is_admin && (
              <Item
                render={<Link to="/admin" />}
                className="px-0 md:hidden"
              >
                <ItemMedia variant="icon">
                  <ServerIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Administration</ItemTitle>
                  <ItemDescription>
                    What needs attention, libraries, users, updates and logs.
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                </ItemActions>
              </Item>
            )}
          </ItemGroup>
        </Section>

        <Section label="Appearance" className={SECTION}>
          <SettingRow
            title="Theme"
            description="System follows your device's light or dark setting."
            first
          >
            <ToggleGroup
              aria-label="Theme"
              value={[theme]}
              onValueChange={(value) => value[0] && setTheme(value[0])}
            >
              <ToggleGroupItem value="system">
                <MonitorIcon />
                System
              </ToggleGroupItem>
              <ToggleGroupItem value="light">
                <SunIcon />
                Light
              </ToggleGroupItem>
              <ToggleGroupItem value="dark">
                <MoonIcon />
                Dark
              </ToggleGroupItem>
            </ToggleGroup>
          </SettingRow>
          <SettingRow
            title="Colour"
            description="OpenPanel's own colour: buttons, the current place, what is chosen."
          >
            <ToggleGroup
              aria-label="Colour"
              value={[accent]}
              onValueChange={(value) =>
                value[0] && setAccent(value[0] as AccentId)
              }
            >
              {ACCENTS.map((a) => (
                <ToggleGroupItem key={a.id} value={a.id}>
                  <ColorSwatch
                    color={resolvedTheme === 'dark' ? a.dark.fill : a.light}
                    className="rounded-full"
                  />
                  {a.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </SettingRow>
          {AVAILABLE_LOCALES.length > 1 && (
            <SettingRow
              title="Language"
              description="The language of OpenPanel itself."
            >
              <Select
                items={AVAILABLE_LOCALES.map((l) => ({
                  value: l.code,
                  label: l.nativeLabel,
                }))}
                value={locale}
                onValueChange={(value) => value && setLocale(value)}
              >
                <SelectTrigger
                  aria-label="Language"
                  className="w-56 max-w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_LOCALES.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.nativeLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
          )}
        </Section>

        <Section label="Home" className={SECTION}>
          {HOME_SECTIONS.map((section, i) => (
            <SettingRow
              key={section.key}
              title={section.title}
              description={section.description}
              first={i === 0}
              inline
            >
              <Switch
                aria-label={section.title}
                checked={sections[section.key]}
                onCheckedChange={(on) => setSection(section.key, on)}
              />
            </SettingRow>
          ))}
          <SettingRow
            title="Stories in parts"
            description="A folder holding a folder for each part of a story, such as JoJo's Bizarre Adventure's eight, shows in the library as one poster that opens to its parts, or as every part."
          >
            <ToggleGroup
              aria-label="Stories in parts"
              value={[grouping]}
              onValueChange={(value) =>
                value[0] && setGrouping(value[0] as LibraryGrouping)
              }
            >
              <ToggleGroupItem value="groups">One poster</ToggleGroupItem>
              <ToggleGroupItem value="parts">Every part</ToggleGroupItem>
            </ToggleGroup>
          </SettingRow>
        </Section>

        <Section label="Series pages" className={SECTION}>
          <SettingRow
            title="Volumes"
            description="How a series lists its volumes."
            first
          >
            <ListOrGrid
              label="Volumes"
              value={volumeViewMode}
              onChange={setVolumeViewMode}
            />
          </SettingRow>
          <SettingRow
            title="Chapters"
            description="How a series lists its chapters."
          >
            <ListOrGrid
              label="Chapters"
              value={chapterViewMode}
              onChange={setChapterViewMode}
            />
          </SettingRow>
        </Section>

        <Section label="Reader" className={SECTION}>
          <SettingRow
            title="Reading mode"
            description="How pages follow one another."
            first
          >
            <ToggleGroup
              aria-label="Reading mode"
              value={[readMode]}
              onValueChange={(value) => value[0] && setReadMode(value[0])}
            >
              <ToggleGroupItem value="scroll">Scroll</ToggleGroupItem>
              <ToggleGroupItem value="single">Single</ToggleGroupItem>
              <ToggleGroupItem value="double">Two pages</ToggleGroupItem>
            </ToggleGroup>
          </SettingRow>
          <SettingRow
            title="Page size"
            description="How a page fits the screen."
          >
            <ToggleGroup
              aria-label="Page size"
              value={[fitMode]}
              onValueChange={(value) => value[0] && setFitMode(value[0])}
            >
              <ToggleGroupItem value="width">Width</ToggleGroupItem>
              <ToggleGroupItem value="height">Height</ToggleGroupItem>
              <ToggleGroupItem value="original">Original</ToggleGroupItem>
            </ToggleGroup>
          </SettingRow>
          <SettingRow
            title="Direction"
            description="The default. Each series can choose its own in the reader."
          >
            <ToggleGroup
              aria-label="Direction"
              value={[direction]}
              onValueChange={(value) => value[0] && setDirection(value[0])}
            >
              <ToggleGroupItem value="ltr">Left to right</ToggleGroupItem>
              <ToggleGroupItem value="rtl">Right to left</ToggleGroupItem>
            </ToggleGroup>
          </SettingRow>
          {'wakeLock' in navigator && (
            <SettingRow
              title="Keep the screen on"
              description="While a book is open, the screen doesn't dim. After ten minutes without a touch it may again."
              inline
            >
              <Switch
                aria-label="Keep the screen on"
                checked={keepScreenOn}
                onCheckedChange={setKeepScreenOn}
              />
            </SettingRow>
          )}
          <ReaderPreview
            readMode={readMode}
            fitMode={fitMode}
            direction={direction}
          />
        </Section>

        <DevicesSection />

        <Section label="Password" className={SECTION}>
          <PasswordForm />
        </Section>
      </div>
    </Page>
  )
}

/** Where the account is signed in, with a way to sign a device out. */
function DevicesSection() {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<string | null>(null)
  const { data: sessions, error } = useQuery({
    queryKey: queryKeys.mySessions(),
    queryFn: fetchMySessions,
  })
  const others = sessions?.filter((s) => !s.current).length ?? 0
  // A few devices at first: someone who signs in often from browsers would otherwise get a list
  // longer than every other setting together.
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? sessions : sessions?.slice(0, DEVICES_SHOWN)

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.mySessions() })

  const signOut = async (session: SessionInfo) => {
    setPending(session.id)
    try {
      await revokeMySession(session.id)
      await refresh()
    } catch (err) {
      toast.error('The device is still signed in.', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setPending(null)
    }
  }

  const signOutOthers = async () => {
    setPending('others')
    try {
      const { revoked } = await revokeMyOtherSessions()
      await refresh()
      toast.success(`${countLabel(revoked, 'device')} signed out.`)
    } catch (err) {
      toast.error('Nothing was signed out.', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setPending(null)
    }
  }

  return (
    <Section label="Devices" className={SECTION}>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <p className="m-0 max-w-md text-sm text-muted-foreground">
          Where you're signed in. Sign out a device you no longer use, or one
          that isn't yours. Changing your password signs out the others too.
        </p>
        {others > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={signOutOthers}
            disabled={pending !== null}
          >
            Sign out other devices
          </Button>
        )}
      </div>
      {error ? (
        <p className="m-0 mt-6 text-sm text-destructive">
          Your devices didn't load.
        </p>
      ) : !sessions ? (
        <Skeleton shape="item" className="mt-6 h-14" />
      ) : (
        <ItemGroup
          render={<ul />}
          className="m-0 mt-6 gap-0 border-y border-border/60 p-0"
        >
          {shown!.map((session, i) => (
            <SessionRow
              key={session.id}
              session={session}
              first={i === 0}
              busy={pending !== null}
              onSignOut={() => signOut(session)}
            />
          ))}
        </ItemGroup>
      )}
      {sessions && sessions.length > DEVICES_SHOWN && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? 'Show fewer' : `Show all ${sessions.length} devices`}
        </Button>
      )}
    </Section>
  )
}

const DEVICES_SHOWN = 5

function ListOrGrid({
  label,
  value,
  onChange,
}: {
  label: string
  value: 'list' | 'grid'
  onChange: (value: 'list' | 'grid') => void
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => next[0] && onChange(next[0])}
    >
      <ToggleGroupItem value="list">
        <ListIcon />
        List
      </ToggleGroupItem>
      <ToggleGroupItem value="grid">
        <GridIcon />
        Grid
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

/** The reader's default layout, drawn small: pages as blank sheets with their numbers. */
function ReaderPreview({
  readMode,
  fitMode,
  direction,
}: {
  readMode: ReadMode
  fitMode: FitMode
  direction: ReadDirection
}) {
  const pageStyle: React.CSSProperties =
    fitMode === 'width'
      ? { width: 84, aspectRatio: '2/3' }
      : fitMode === 'height'
        ? { height: 120, aspectRatio: '2/3' }
        : { width: 64, aspectRatio: '2/3' }

  const sheet = (n: number) => (
    <div
      key={n}
      className="flex shrink-0 items-end justify-center border border-field-edge bg-field-surface pb-2 font-mono text-[11px] text-muted-foreground tabular-nums"
      style={pageStyle}
    >
      {n}
    </div>
  )

  return (
    <Card
      aria-label="Preview of the reader"
      className="mt-8 gap-0 [--card-padding:0]"
    >
      <div className="flex items-center justify-between border-b border-field-edge px-4 py-2">
        <span className="eyebrow">Preview</span>
        <span className="font-mono text-[11px] text-muted-foreground uppercase">
          {direction === 'rtl' ? 'Right to left' : 'Left to right'}
        </span>
      </div>
      <div className="flex h-44 items-center justify-center overflow-hidden px-4">
        {readMode === 'scroll' ? (
          <div className="flex h-full flex-col items-center gap-1.5 overflow-hidden pt-4">
            {[1, 2, 3].map(sheet)}
          </div>
        ) : readMode === 'double' ? (
          <div
            className={cn(
              'flex gap-1',
              direction === 'rtl' && 'flex-row-reverse',
            )}
          >
            {[1, 2].map(sheet)}
          </div>
        ) : (
          sheet(1)
        )}
      </div>
    </Card>
  )
}

function PasswordForm() {
  const queryClient = useQueryClient()
  const [round, setRound] = useState(0)
  const [pending, setPending] = useState(false)
  const [changed, setChanged] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = async (values: Record<string, unknown>) => {
    if (pending) return
    const current = String(values.currentPassword ?? '')
    const next = String(values.newPassword ?? '')
    if (next !== String(values.confirmPassword ?? '')) {
      setErrors({ confirmPassword: "The two new passwords don't match." })
      return
    }
    setPending(true)
    setErrors({})
    setChanged(false)
    try {
      await changePassword(current, next)
      void queryClient.invalidateQueries({ queryKey: queryKeys.mySessions() })
      setChanged(true)
      // A fresh form: the fields empty out.
      setRound((r) => r + 1)
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        // The server names the current password when that's what was wrong.
        setErrors(
          /current password/i.test(err.message)
            ? { currentPassword: "That isn't your current password." }
            : { newPassword: err.message },
        )
      } else {
        toast.error("The password wasn't changed.", {
          description: err instanceof Error ? err.message : undefined,
        })
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <Form
      key={round}
      errors={errors}
      onFormSubmit={submit}
      className="max-w-md"
    >
      <Field name="currentPassword">
        <FieldLabel>Current password</FieldLabel>
        <Input required type="password" autoComplete="current-password" />
        <FieldError match="valueMissing">
          Enter the password you use now.
        </FieldError>
        {errors.currentPassword && (
          <FieldError match>{errors.currentPassword}</FieldError>
        )}
      </Field>
      <Field name="newPassword">
        <FieldLabel>New password</FieldLabel>
        <Input
          required
          type="password"
          autoComplete="new-password"
          minLength={4}
        />
        <FieldDescription>At least 4 characters.</FieldDescription>
        <FieldError match="valueMissing">Choose a new password.</FieldError>
        <FieldError match="tooShort">Use at least 4 characters.</FieldError>
        {errors.newPassword && (
          <FieldError match>{errors.newPassword}</FieldError>
        )}
      </Field>
      <Field name="confirmPassword">
        <FieldLabel>New password, again</FieldLabel>
        <Input required type="password" autoComplete="new-password" />
        <FieldError match="valueMissing">
          Type the new password once more.
        </FieldError>
        {errors.confirmPassword && (
          <FieldError match>{errors.confirmPassword}</FieldError>
        )}
      </Field>
      <FormActions align={changed ? 'between' : 'end'}>
        {changed && (
          <p
            role="status"
            className="m-0 flex items-center gap-1.5 text-sm text-success"
          >
            <CheckIcon className="size-4" aria-hidden />
            Your password is changed, and your other devices are signed out.
          </p>
        )}
        <Button type="submit" aria-busy={pending} className="relative">
          <span className={pending ? 'invisible' : undefined}>
            Change password
          </span>
          {pending && (
            <Spinner label="Changing the password" className="absolute" />
          )}
        </Button>
      </FormActions>
    </Form>
  )
}
