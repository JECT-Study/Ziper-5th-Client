import { useQueryClient } from '@tanstack/react-query';
import {
  getGetBoardsQueryKey,
  useCreateBoard,
  useGetBoards,
  type getBoardsResponse,
} from '@ziper/api';
import { useRef, useState, type ReactNode } from 'react';
import { Button, Checkbox, Icon, LoadingScreen, TextField } from '../../components';
import * as loading from '../../components/LoadingScreen.css';
import * as textField from '../../components/TextField.css';
import { productLimits } from '@ziper/api/product-fields';
import { useForm, useStore } from '@tanstack/react-form';
import * as v from 'valibot';
import { boardNameSchema, normalizeBoardName } from '../board/board-name';
import { CardImagePicker } from './card-image-picker';
import { InlineEntry, useInlineEntryTrigger } from './inline-entry';
import { ProductTagPicker } from './product-tag-picker';
import { productFields, requiredImage } from './product-schema';
import { useProductLookup, type ExtractProduct, type ProductLookup } from './product-lookup';
import { useSaveProduct, type CardImage, type ProductSaveResult } from './use-save-product';
import { useLinkedImage } from './use-linked-image';
import * as styles from './product-save.css';

const won = new Intl.NumberFormat('ko-KR');
const saveSchema = v.object({ ...productFields, image: requiredImage<CardImage | null>() });

type ScreenProps = {
  url: string | null;
  extract?: ExtractProduct | null;
  onClose: () => void | Promise<unknown>;
  onOpenBoard: (boardId: number) => Promise<unknown>;
  /** 공유로 열면 돌아갈 입력 화면이 없어 넘기지 않는다. */
  onChangeLink?: () => void;
  entryMode?: 'auto' | 'manual' | 'web';
  initialDraft?: InitialDraft;
};

export function ProductLoading({ extracting = false }: { extracting?: boolean }) {
  return (
    <LoadingScreen
      message="상품 정보를 가져오고 있어요"
      description={extracting ? '쇼핑몰과 대표 이미지, 상품명, 가격을 확인하고 있어요.' : undefined}
      cover
    />
  );
}

function useClose(onClose: ScreenProps['onClose'], busy = false) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle');

  const disabled = busy || status === 'busy';
  async function close() {
    if (disabled) return;
    setStatus('busy');
    try {
      await onClose();
    } catch {
      setStatus('error');
    }
  }

  return {
    close,
    disabled,
    error: status === 'error' ? '화면을 닫지 못했어요. 다시 시도해 주세요.' : null,
  };
}

function DuplicateProduct({ onClose }: Pick<ScreenProps, 'onClose'>) {
  const { close, disabled, error } = useClose(onClose);
  return (
    <main className={styles.notice}>
      <button
        type="button"
        className={styles.noticeClose}
        aria-label="닫기"
        disabled={disabled}
        onClick={close}
      >
        <Icon name="xmark-line" />
      </button>
      <Icon name="exclamation-circle-fill" size={48} className={styles.noticeIcon} />
      <p className={loading.message} role="alert">
        {error ?? '이미 저장한 상품입니다'}
      </p>
    </main>
  );
}

export function ScreenShell({
  children,
  onClose,
  busy,
  back,
}: {
  children: ReactNode;
  onClose: ScreenProps['onClose'];
  busy?: boolean;
  back?: boolean;
}) {
  const { close, disabled, error } = useClose(onClose, busy);
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <button
          className={styles.close}
          type="button"
          aria-label={back ? '뒤로 가기' : '닫기'}
          disabled={disabled}
          onClick={close}
        >
          <Icon name={back ? 'chevron-left-line' : 'xmark-line'} />
        </button>
        <h1 className={styles.title}>상품 저장</h1>
      </header>
      <div className={styles.body}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {children}
      </div>
    </main>
  );
}

const saveErrors = {
  'auth-required': '로그인한 뒤 상품을 저장할 수 있어요.',
  failed: '저장하지 못했어요. 다시 시도해 주세요.',
  unknown: '저장 결과를 확인할 수 없어요. 다시 저장하기 전 보드를 확인해 주세요.',
};

type InitialDraft = {
  name?: string;
  memo: string;
  image: CardImage | null;
  tags: string[];
  boardIds: number[];
};

export function ProductSaveScreen({
  url,
  extract = null,
  paused = false,
  ...formProps
}: ScreenProps & { paused?: boolean }) {
  const { onClose } = formProps;
  const { data, isPending, isLoadingError, refetch } = useProductLookup(url, extract, paused);

  if (url && isPending) return <ProductLoading extracting={formProps.entryMode === 'auto'} />;
  if (data?.status === 'duplicate') return <DuplicateProduct onClose={onClose} />;
  if (url && data?.status === 'ready')
    return <ProductForm {...formProps} lookup={data} sourceURL={url} />;

  return (
    <ScreenShell onClose={onClose}>
      {(!url || data?.status === 'unsupported') && (
        <p role="status">
          지원하지 않는 상품 링크예요. 쇼핑몰의 상품 페이지에서 다시 공유해 주세요.
        </p>
      )}
      {data?.status === 'auth-required' && <p role="status">{saveErrors[data.status]}</p>}
      {isLoadingError && (
        <>
          <p role="alert">상품 정보를 불러오지 못했어요.</p>
          <Button onClick={() => void refetch()}>다시 시도</Button>
        </>
      )}
    </ScreenShell>
  );
}

function FieldHeading({ title, count }: { title: string; count: number }) {
  return (
    <div className={styles.fieldHeading}>
      <p className={styles.label}>
        {title}{' '}
        <span className={styles.required} role="img" aria-label="필수">
          *
        </span>
      </p>
      <span>{count}개 선택됨</span>
    </div>
  );
}

function ProductForm({
  lookup,
  sourceURL,
  onClose,
  onOpenBoard,
  onChangeLink,
  entryMode,
  initialDraft,
}: Omit<ScreenProps, 'url'> & {
  lookup: Extract<ProductLookup, { status: 'ready' }>;
  sourceURL: string;
}) {
  const { url, shop, product } = lookup;
  const linkedImage = product?.imageURL;
  const manualHint =
    entryMode === 'web'
      ? '웹에서는 자동 입력을 지원하지 않아요. 상품 정보를 직접 입력해 주세요.'
      : entryMode === 'auto'
        ? '상품 정보를 자동으로 가져오지 못했어요. 직접 입력해서 저장할 수 있어요.'
        : entryMode === 'manual'
          ? '이 링크는 자동 입력을 지원하지 않아요. 직접 입력해서 저장할 수 있어요.'
          : undefined;
  const linkedImageLoad = useLinkedImage(linkedImage);
  const [tagDraft, setTagDraft] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const loadedBoards = useGetBoards();
  const boards = loadedBoards.data
    ? loadedBoards.data.data.boards
    : loadedBoards.isError
      ? 'error'
      : 'loading';
  const createBoardMutation = useCreateBoard();
  const saveProduct = useSaveProduct();
  const [boardName, setBoardName] = useState<string | null>(null);
  const [boardError, setBoardError] = useState(false);
  const [saveResult, setSaveResult] = useState<ProductSaveResult | null>(null);
  const [opening, setOpening] = useState<'idle' | 'busy' | 'error'>('idle');
  const boardList = useRef<HTMLUListElement>(null);
  const boardTrigger = useInlineEntryTrigger(boardName !== null);
  const busy = useRef(false);

  const form = useForm({
    defaultValues: {
      productTitle: product?.name || initialDraft?.name || '',
      price: product?.price != null ? won.format(product.price) : '',
      memo: initialDraft?.memo ?? '',
      tags: initialDraft?.tags ?? ([] as string[]),
      boardIds: initialDraft?.boardIds ?? ([] as number[]),
      image: (linkedImage
        ? { kind: 'linked-product', url: linkedImage }
        : (initialDraft?.image ?? null)) as CardImage | null,
    },
    validators: { onMount: saveSchema, onChange: saveSchema },
    onSubmit: async ({ value }) => {
      if (!image || busy.current) return;
      const fields = v.parse(saveSchema, value);
      busy.current = true;
      setSaveResult(null);
      try {
        const result = await saveProduct.mutateAsync({
          url,
          sharedUrl: sourceURL === url ? null : sourceURL,
          shop,
          name: fields.productTitle,
          price: fields.price,
          metadataSource: product ? 'CLIENT' : 'MANUAL',
          image,
          tags: fields.tags,
          memo: fields.memo,
          boardIds: fields.boardIds,
        });
        setSaveResult(result);
        if (result.status === 'done') await openBoard(result.boardId);
      } catch {
        setSaveResult({ status: 'unknown' });
      } finally {
        busy.current = false;
      }
    },
  });
  const selectedImage = useStore(form.store, (state) => state.values.image);
  const title = useStore(form.store, (state) => state.values.productTitle);
  const price = useStore(form.store, (state) => state.values.price);
  const selectedTags = useStore(form.store, (state) => state.values.tags);
  const selectedBoards = useStore(form.store, (state) => state.values.boardIds);
  const [valid, saving] = useStore(form.store, (state) => [state.isValid, state.isSubmitting]);
  const setImage = (next: CardImage) => form.setFieldValue('image', next);
  const image =
    selectedImage?.kind === 'linked-product' && linkedImageLoad.status !== 'ready'
      ? null
      : selectedImage;
  const creatingBoard = createBoardMutation.isPending;
  const pending = saving ? 'save' : creatingBoard ? 'board' : null;
  const boardNames = typeof boards === 'string' ? [] : boards.map((board) => board.name);
  const canCreateBoard =
    boardName !== null &&
    typeof boards !== 'string' &&
    v.is(boardNameSchema(boardNames), boardName);
  const canSave = Boolean(
    valid &&
    tagDraft === null &&
    image &&
    typeof boards !== 'string' &&
    // 서버가 거절해 아무것도 바뀌지 않은 실패만 다시 보낼 수 있다.
    (!saveResult || (saveResult.status === 'rejected' && saveResult.reason === 'failed')),
  );
  const saveError =
    saveResult?.status === 'rejected'
      ? saveErrors[saveResult.reason]
      : saveResult?.status === 'unknown' && saveErrors.unknown;

  function closeBoardEntry() {
    setBoardError(false);
    setBoardName(null);
  }
  async function createBoard() {
    if (!boardName || !canCreateBoard || busy.current) return;
    busy.current = true;
    setBoardError(false);
    try {
      const { data: board } = await createBoardMutation.mutateAsync({
        data: { name: normalizeBoardName(boardName) },
      });
      queryClient.setQueryData<getBoardsResponse>(
        getGetBoardsQueryKey(),
        (current) =>
          current && {
            ...current,
            data: {
              ...current.data,
              boards: [{ ...board, previewImages: [] }, ...current.data.boards],
            },
          },
      );
      void queryClient.invalidateQueries({ queryKey: getGetBoardsQueryKey() });
      form.setFieldValue('boardIds', (list) => [...list, board.boardId]);
      closeBoardEntry();
      boardList.current?.scrollTo(0, 0);
    } catch {
      setBoardError(true);
    } finally {
      busy.current = false;
    }
  }

  async function openBoard(boardId: number) {
    setOpening('busy');
    try {
      await onOpenBoard(boardId);
    } catch {
      setOpening('error');
    }
  }

  if (saveResult?.status === 'duplicate') return <DuplicateProduct onClose={onClose} />;
  if (saveResult?.status === 'done') {
    return (
      <ScreenShell onClose={onClose} busy={opening !== 'error'}>
        {opening === 'error' ? (
          <footer className={styles.footer}>
            <p role="alert">상품을 저장했지만 보드를 열지 못했어요.</p>
            <Button onClick={() => void openBoard(saveResult.boardId)}>보드 열기</Button>
          </footer>
        ) : (
          <LoadingScreen message="상품을 저장한 보드를 여는 중이에요" />
        )}
      </ScreenShell>
    );
  }
  return (
    <ScreenShell onClose={onClose} busy={pending !== null}>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave && pending === null) void form.handleSubmit();
        }}
      >
        <div className={styles.fields}>
          <TextField
            className={styles.linkField}
            variant="box"
            label="상품 링크"
            value={url}
            readOnly
            trailing={
              onChangeLink && (
                <button
                  type="button"
                  className={textField.action}
                  aria-label="상품 링크 지우기"
                  disabled={pending !== null}
                  onClick={onChangeLink}
                >
                  <Icon name="xmark-circle-fill" />
                </button>
              )
            }
          />
          <CardImagePicker
            image={image}
            setImage={setImage}
            linkedURL={linkedImage}
            linkedImage={linkedImageLoad}
            shop={shop}
            name={title}
            price={price}
            hint={product ? undefined : manualHint}
          />
          <form.Field name="productTitle">
            {(field) => (
              <TextField
                label="상품명"
                variant="box"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onClear={() => field.handleChange('')}
                error={field.state.meta.errors[0]?.message || undefined}
                required
              />
            )}
          </form.Field>
          <form.Field name="price">
            {(field) => (
              <TextField
                label="가격"
                variant="box"
                value={field.state.value}
                inputMode="numeric"
                placeholder="ex)10,000원"
                error={
                  (field.state.value.trim() && field.state.meta.errors[0]?.message) || undefined
                }
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={() => {
                  const price = v.safeParse(productFields.price, field.state.value);
                  if (price.success) field.handleChange(won.format(price.output));
                }}
                onClear={() => field.handleChange('')}
                required
              />
            )}
          </form.Field>
          <section className={styles.group} aria-label="해시태그">
            <FieldHeading title="해시태그" count={selectedTags.length} />
            <ProductTagPicker
              selected={selectedTags}
              onChange={(tags) => form.setFieldValue('tags', tags)}
              draft={tagDraft}
              onDraftChange={setTagDraft}
              action="추가"
            />
            {selectedTags.length === 0 && (
              <p className={styles.hint}>저장하려면 해시태그를 1개 이상 선택해 주세요.</p>
            )}
          </section>
          <form.Field name="memo">
            {(field) => (
              <TextField
                label="한 줄 메모(선택)"
                variant="box"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onClear={() => field.handleChange('')}
                maxLength={productLimits.memoLength}
              />
            )}
          </form.Field>
          <section className={styles.group} aria-label="보드 선택">
            <FieldHeading title="보드 선택" count={selectedBoards.length} />
            <div className={styles.boardPanel}>
              {boards === 'loading' ? (
                <p className={styles.feedback} role="status">
                  보드를 불러오는 중이에요.
                </p>
              ) : boards === 'error' ? (
                <>
                  <p className={styles.error} role="alert">
                    보드를 불러오지 못했어요.
                  </p>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => void loadedBoards.refetch()}
                  >
                    보드 다시 불러오기
                  </Button>
                </>
              ) : (
                <>
                  {boards.length > 0 ? (
                    <ul className={styles.boardList} ref={boardList}>
                      {boards.map((board) => (
                        <li className={styles.boardRow} key={board.boardId}>
                          <Checkbox
                            className={styles.boardCheck}
                            checked={selectedBoards.includes(board.boardId)}
                            onChange={(event) => {
                              const { checked } = event.currentTarget;
                              form.setFieldValue('boardIds', (ids) =>
                                checked
                                  ? [...ids, board.boardId]
                                  : ids.filter((id) => id !== board.boardId),
                              );
                            }}
                          >
                            {board.name}
                            <span aria-hidden="true" className={styles.boardCount}>
                              {board.productCount}개
                            </span>
                          </Checkbox>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.feedback}>첫 보드를 만들어 주세요.</p>
                  )}
                  <div className={styles.boardActions}>
                    {boardName === null ? (
                      <button
                        type="button"
                        className={styles.addBoard}
                        ref={boardTrigger}
                        onClick={() => setBoardName('')}
                      >
                        <Icon name="plus-small-line" size={16} />새 보드 만들기
                      </button>
                    ) : (
                      <InlineEntry
                        label="새 보드 이름"
                        value={boardName}
                        maxLength={productLimits.boardNameLength}
                        action="완료"
                        variant="secondary"
                        placeholder="보드 이름"
                        helperText="최대 10자까지 입력 가능해요"
                        loading={creatingBoard}
                        disabled={!canCreateBoard}
                        onChange={setBoardName}
                        onConfirm={() => void createBoard()}
                        onCancel={closeBoardEntry}
                      />
                    )}
                    {boardError && (
                      <p className={styles.error} role="alert">
                        보드를 만들지 못했어요.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
            {selectedBoards.length === 0 && (
              <p className={styles.hint}>저장하려면 보드를 1개 이상 선택해 주세요.</p>
            )}
          </section>
        </div>
        <footer className={styles.footer}>
          {saveError && (
            <p className={styles.error} role="alert">
              {saveError}
            </p>
          )}
          <Button
            type="submit"
            loading={pending === 'save'}
            disabled={!canSave || pending !== null}
          >
            보드에 저장하기
          </Button>
        </footer>
      </form>
    </ScreenShell>
  );
}
