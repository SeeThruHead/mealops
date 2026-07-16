import { Badge, Button, Card, Group, Stack, Text, Textarea } from "@mantine/core"
import { useState } from "react"

export type NoteAuthor = "user" | "agent"

export interface JournalNote {
  readonly id: string
  readonly at: string // ISO datetime
  readonly author: NoteAuthor
  readonly text: string
  readonly tags?: ReadonlyArray<string>
}

export interface JournalTimelineProps {
  readonly notes: ReadonlyArray<JournalNote>
}

export function JournalTimeline({ notes }: JournalTimelineProps) {
  if (notes.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="md">
        No notes yet. Anything you tell the agent worth remembering lands here.
      </Text>
    )
  }
  return (
    <Stack gap="sm">
      {notes.map((note) => (
        <Card key={note.id} py="sm">
          <Group justify="space-between" mb={4}>
            <Group gap="xs">
              <Badge color={note.author === "agent" ? "violet" : "teal"} size="sm">
                {note.author === "agent" ? "🤖 agent" : "you"}
              </Badge>
              {note.tags?.map((t) => (
                <Badge key={t} size="sm" variant="outline" color="gray">
                  {t}
                </Badge>
              ))}
            </Group>
            <Text size="xs" c="dimmed">
              {note.at}
            </Text>
          </Group>
          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
            {note.text}
          </Text>
        </Card>
      ))}
    </Stack>
  )
}

export interface NoteComposerProps {
  readonly onSubmit: (text: string) => void
  readonly placeholder?: string
}

export function NoteComposer({ onSubmit, placeholder = "Log anything: labs, BP, how the week actually went…" }: NoteComposerProps) {
  const [text, setText] = useState("")
  return (
    <Stack gap="xs">
      <Textarea
        aria-label="New note"
        placeholder={placeholder}
        autosize
        minRows={2}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      <Group justify="flex-end">
        <Button
          disabled={text.trim().length === 0}
          onClick={() => {
            onSubmit(text.trim())
            setText("")
          }}
        >
          Add note
        </Button>
      </Group>
    </Stack>
  )
}
