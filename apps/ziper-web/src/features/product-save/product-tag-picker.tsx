import { useListTags } from '@ziper/api';
import { seasonTags, tagInputHint } from '@ziper/api/product-fields';
import { useState } from 'react';
import * as v from 'valibot';
import { Button, ChipFilter, Icon } from '../../components';
import { InlineEntry, useInlineEntryTrigger } from './inline-entry';
import { newTagSchema } from './product-schema';
import * as styles from './product-save.css';

type Props = {
  selected: readonly string[];
  onChange: (tags: string[]) => void;
  draft: string | null;
  onDraftChange: (draft: string | null) => void;
  action: string;
};

export function ProductTagPicker({ selected, onChange, draft, onDraftChange, action }: Props) {
  const triggerRef = useInlineEntryTrigger(draft !== null);
  const { data, isError, isFetching, refetch } = useListTags();
  const [initialTags] = useState(selected);
  const [added, setAdded] = useState<string[]>([]);
  const userTags = data?.data.tags.map(({ title }) => title) ?? [];
  const saved = new Set([...seasonTags, ...userTags, ...initialTags]);
  const options = [...saved, ...added.filter((tag) => !saved.has(tag))];
  const input = draft === null ? null : v.safeParse(newTagSchema(options), draft);

  function select(tag: string, checked: boolean) {
    onChange(checked ? [...selected, tag] : selected.filter((item) => item !== tag));
  }

  function add() {
    if (!input?.success) return;
    setAdded([...added, input.output]);
    select(input.output, true);
    onDraftChange(null);
  }

  return (
    <>
      <div className={styles.tags}>
        {options.map((tag) => {
          const checked = selected.includes(tag);
          const chip = (
            <ChipFilter
              className={checked ? undefined : styles.tag}
              key={tag}
              selected={checked}
              onClick={() => select(tag, !checked)}
            >
              {tag}
            </ChipFilter>
          );
          if (saved.has(tag)) return chip;
          return (
            <span className={styles.customTag} key={tag}>
              {chip}
              <button
                type="button"
                className={styles.removeTag}
                aria-label={tag + ' 해시태그 삭제'}
                onClick={() => {
                  setAdded(added.filter((item) => item !== tag));
                  select(tag, false);
                }}
              >
                <Icon name="xmark-circle-fill" size={16} />
              </button>
            </span>
          );
        })}
        {draft === null && (
          <ChipFilter
            className={styles.addTag}
            ref={triggerRef}
            aria-pressed={undefined}
            onClick={() => onDraftChange('')}
          >
            +직접 추가
          </ChipFilter>
        )}
      </div>
      {draft !== null && (
        <InlineEntry
          label="새 해시태그"
          value={draft}
          helperText={tagInputHint}
          error={input?.issues?.[0].message || undefined}
          action={action}
          disabled={!input?.success}
          onChange={onDraftChange}
          onConfirm={add}
          onCancel={() => onDraftChange(null)}
        />
      )}
      {isError && (
        <Button
          variant="secondary"
          size="small"
          loading={isFetching}
          onClick={() => void refetch()}
        >
          해시태그 다시 불러오기
        </Button>
      )}
    </>
  );
}
