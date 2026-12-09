import { createFileRoute } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { usePlatform } from '../bridge/provider';
import {
  BottomNavigation,
  BottomSheet,
  Button,
  Checkbox,
  ChipFilter,
  Divider,
  Footer,
  HeaderIconButton,
  HeaderMain,
  HeaderSub,
  Icon,
  Modal,
  Radio,
  SegmentedControl,
  SocialLoginButton,
  TextField,
  Toast,
  type BottomTab,
  type IconName,
} from '../components';
import { platformErrorMessage } from '../platform/platform-error';
import * as styles from '../styles/design-system.css';

// 디자인 시스템 컴포넌트를 한눈에 확인하는 개발용 페이지. Figma "Design_필수산출물_디자인시스템"과 비교할 때 쓴다.
export const Route = createFileRoute('/design-system')({
  component: DesignSystemPage,
});

const ICON_NAMES: IconName[] = [
  'house-fill',
  'house-line',
  'grid-fill',
  'grid-line',
  'hand-point-up-fill',
  'hand-point-up-line',
  'person-fill',
  'person-line',
  'bell-line',
  'chevron-left-line',
  'chevron-right-line',
  'chevron-up-line',
  'chevron-down-line',
  'chevron-right-small-line',
  'xmark-line',
  'xmark-circle-fill',
  'plus-fill',
  'plus-small-fill',
  'plus-small-line',
  'dot3-horizontal-line',
  'arrow-up-right-fill',
  'pencil-fill',
  'eye-fill',
  'eye-slash-fill',
  'signup-loading',
];

function DesignSystemPage() {
  const [text, setText] = useState('Text Typing');
  const [box, setBox] = useState('');
  const [checked, setChecked] = useState(true);
  const [radio, setRadio] = useState('선택지 1');
  const [chip, setChip] = useState('b');
  const [segment, setSegment] = useState<'a' | 'b'>('a');
  const [tab, setTab] = useState<BottomTab>('home');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <main className={styles.page}>
      <Section title="Header">
        <HeaderMain right={<HeaderIconButton icon="house-fill" label="홈" />} />
        <HeaderSub
          title="상품 저장"
          onBack={() => {}}
          right={<HeaderIconButton icon="chevron-right-line" label="다음" />}
        />
      </Section>

      <Section title="Button">
        {(['primary', 'secondary'] as const).map((variant) => (
          <div key={variant} className={styles.stack}>
            {(['large', 'medium', 'small'] as const).map((size) => (
              <div key={size} className={styles.row}>
                <Button variant={variant} size={size} leftIcon="plus-small-line">
                  레이블
                </Button>
                <Button variant={variant} size={size} disabled leftIcon="plus-small-line">
                  레이블
                </Button>
                <Button variant={variant} size={size} loading>
                  레이블
                </Button>
              </div>
            ))}
          </div>
        ))}
      </Section>

      <Section title="Social login">
        <SocialLoginButton provider="naver" />
        <SocialLoginButton provider="kakao" />
        <SocialLoginButton provider="apple" />
      </Section>

      <Section title="TextField · underline">
        <TextField
          label="Label"
          placeholder="Placeholder"
          helperText="Helper message"
          maxLength={8}
          showCounter
          value=""
          onChange={() => {}}
        />
        <TextField
          label="Label"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onClear={() => setText('')}
          helperText="Helper message"
          maxLength={20}
          showCounter
        />
        <TextField
          label="Label"
          value="Text Complete"
          readOnly
          success
          helperText="Helper message"
        />
        <TextField
          label="Label"
          value="Text Complete"
          readOnly
          error="Helper message"
          onClear={() => {}}
        />
        <TextField label="Label" placeholder="Disable" disabled />
        <TextField
          label="Label"
          placeholder="Placeholder"
          helperText="Helper message"
          trailing={<span className={styles.timer}>00:54</span>}
        />
        <TextField
          label="Label"
          type="password"
          defaultValue="Placeholder"
          helperText="Helper message"
        />
      </Section>

      <Section title="TextField · box">
        <TextField
          variant="box"
          label="Label"
          placeholder="example@ject6team.net"
          value={box}
          onChange={(e) => setBox(e.target.value)}
          onClear={() => setBox('')}
          helperText="Helper message"
          maxLength={30}
          showCounter
        />
        <TextField
          variant="box"
          label="Label"
          value="example@ject6team.net"
          readOnly
          error="Helper message"
        />
        <TextField variant="box" label="Label" placeholder="example@ject6team.net" disabled />
      </Section>

      <Section title="Checkbox · Radio · Chip · Segmented">
        <Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)}>
          [필수] 이용약관 동의
        </Checkbox>
        <Checkbox checked={!checked} onChange={(e) => setChecked(!e.target.checked)}>
          [선택] 마케팅 수신 동의
        </Checkbox>
        {['선택지 1', '선택지 2'].map((label) => (
          <Radio
            key={label}
            name="design-system-radio"
            checked={radio === label}
            onChange={() => setRadio(label)}
          >
            {label}
          </Radio>
        ))}
        <div className={styles.row}>
          {['a', 'b'].map((id) => (
            <ChipFilter key={id} selected={chip === id} onClick={() => setChip(id)}>
              레이블
            </ChipFilter>
          ))}
        </div>
        <SegmentedControl
          items={[
            { value: 'a', label: 'Label' },
            { value: 'b', label: 'Label' },
          ]}
          value={segment}
          onChange={setSegment}
        />
      </Section>

      <Section title="Divider · Toast">
        <Divider />
        <Divider tone="strong" />
        <Divider size="md" />
        <Divider size="md" tone="strong" />
        <Toast>인증번호가 발송되었어요</Toast>
      </Section>

      <Section title="Footer · Modal · BottomSheet">
        <Footer>
          <Button>레이블</Button>
        </Footer>
        <Footer layout="split">
          <Button variant="secondary">레이블</Button>
          <Button>레이블</Button>
        </Footer>
        <Footer layout="stack">
          <Button>레이블</Button>
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            바텀시트 열기
          </Button>
        </Footer>
        <Button size="small" onClick={() => setModalOpen(true)}>
          모달 열기
        </Button>
      </Section>

      <Section title="웹·네이티브 액션 시트">
        <PlatformSheetExample />
      </Section>

      <Section title="Icon">
        <div className={styles.icons}>
          {ICON_NAMES.map((name) => (
            <span key={name} title={name}>
              <Icon name={name} />
            </span>
          ))}
        </div>
      </Section>

      <Section title="BottomNavigation">
        <BottomNavigation active={tab} onSelect={setTab} onAdd={() => {}} />
      </Section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="모달타이틀"
        description="서브내용 문구가 들어갑니다"
        actions={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              취소
            </Button>
            <Button onClick={() => setModalOpen(false)}>확인</Button>
          </>
        }
      />
      <BottomSheet
        open={sheetOpen}
        title="Title"
        onClose={() => setSheetOpen(false)}
        footer={
          <Footer layout="stack">
            <Button>레이블</Button>
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              닫기
            </Button>
          </Footer>
        }
      >
        <div className={styles.sheetBody} />
      </BottomSheet>
    </main>
  );
}

function PlatformSheetExample() {
  const { platform, status } = usePlatform();
  const pending = useRef(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);

  async function open(longList: boolean) {
    if (pending.current) return;
    pending.current = true;
    setFeedback(null);
    try {
      const result = await platform.sheets.actions({
        title: longList
          ? '좁은 화면에서 긴 제목과 항목을 확인해요. 아래로 스크롤하면 마지막 항목까지 선택할 수 있어요.'
          : '작업 선택',
        actions: longList
          ? Array.from({ length: 20 }, (_, index) => ({
              id: `action-${index + 1}`,
              label:
                index === 0
                  ? '선택 항목 1 · 화면 너비를 넘는 긴 문구도 버튼 안에서 자연스럽게 줄바꿈돼요.'
                  : `선택 항목 ${index + 1}`,
            }))
          : [
              { id: 'save', label: '저장' },
              { id: 'delete', label: '삭제', destructive: true },
            ],
      });
      setFeedback({
        message: result.status === 'selected' ? `선택: ${result.actionId}` : '취소됨',
      });
    } catch (error) {
      const message = platformErrorMessage(error);
      if (message) setFeedback({ message, error: true });
    } finally {
      pending.current = false;
    }
  }

  return (
    <>
      <Button onClick={() => open(false)} disabled={status === 'initializing'}>
        공통 액션 시트 열기
      </Button>
      <Button variant="secondary" onClick={() => open(true)} disabled={status === 'initializing'}>
        긴 액션 시트 열기
      </Button>
      {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <div className={styles.stack}>{children}</div>
    </section>
  );
}
