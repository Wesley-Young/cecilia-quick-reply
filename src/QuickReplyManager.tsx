import { Button, Separator, SettingRow, Stack, Switch, TextField, toast } from '@acidify/cecilia-plugin-sdk/ui';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import {
  defaultQuickReplies,
  isDefaultQuickReplies,
  maxQuickReplyCount,
  type QuickReplyConfig,
  validateQuickReplyText,
} from './config.ts';
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, TrashIcon } from './icons.tsx';

export interface QuickReplyManagerProps {
  config: QuickReplyConfig;
  updateConfig: (patch: Record<string, unknown>) => Promise<void>;
  compact?: boolean;
}

function errorMessageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '保存失败，请重试';
}

export function QuickReplyManager({ config, updateConfig, compact = false }: QuickReplyManagerProps) {
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState<string | undefined>();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editError, setEditError] = useState<string | undefined>();
  const [optimisticAutoSend, setOptimisticAutoSend] = useState<boolean | null>(null);
  const [optimisticReplies, setOptimisticReplies] = useState<string[] | null>(null);

  const autoSendVersionRef = useRef(0);
  const repliesVersionRef = useRef(0);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const autoSend = optimisticAutoSend ?? config.autoSend;
  const replies = optimisticReplies ?? config.replies;
  const repliesRef = useRef(replies);
  repliesRef.current = replies;

  const activeEditIndex = editingIndex !== null && editingIndex < replies.length ? editingIndex : null;
  const reachedLimit = replies.length >= maxQuickReplyCount;

  const enqueueWrite = (task: () => Promise<void>) => {
    const next = writeQueueRef.current.then(task, task);
    writeQueueRef.current = next;
    return next;
  };

  const handleToggleAutoSend = (selected: boolean) => {
    const version = ++autoSendVersionRef.current;
    setOptimisticAutoSend(selected);
    void enqueueWrite(async () => {
      try {
        await updateConfig({ autoSend: selected });
      } catch (error) {
        toast.danger(errorMessageOf(error));
      } finally {
        if (mountedRef.current && autoSendVersionRef.current === version) {
          setOptimisticAutoSend(null);
        }
      }
    });
  };

  const persistReplies = (next: string[], successMessage?: string) => {
    const version = ++repliesVersionRef.current;
    repliesRef.current = next;
    setOptimisticReplies(next);
    void enqueueWrite(async () => {
      try {
        await updateConfig({ replies: next });
        if (successMessage) toast(successMessage);
      } catch (error) {
        toast.danger(errorMessageOf(error));
      } finally {
        if (mountedRef.current && repliesVersionRef.current === version) {
          setOptimisticReplies(null);
        }
      }
    });
  };

  const handleAdd = (event?: FormEvent) => {
    event?.preventDefault();
    const current = repliesRef.current;
    if (current.length >= maxQuickReplyCount) {
      setDraftError(`最多添加 ${maxQuickReplyCount} 条快捷回复`);
      return;
    }
    const check = validateQuickReplyText(draft, current);
    if (!check.ok) {
      setDraftError(check.message);
      return;
    }
    setDraft('');
    setDraftError(undefined);
    persistReplies([...current, check.text], '已添加快捷回复');
  };

  const startEdit = (index: number) => {
    const current = repliesRef.current[index];
    if (current === undefined) return;
    setEditingIndex(index);
    setEditDraft(current);
    setEditError(undefined);
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditDraft('');
    setEditError(undefined);
  };

  const saveEdit = () => {
    if (activeEditIndex === null) return;
    const current = repliesRef.current;
    const check = validateQuickReplyText(editDraft, current, activeEditIndex);
    if (!check.ok) {
      setEditError(check.message);
      return;
    }
    if (check.text === current[activeEditIndex]) {
      cancelEdit();
      return;
    }
    const next = [...current];
    next[activeEditIndex] = check.text;
    cancelEdit();
    persistReplies(next, '已更新快捷回复');
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const current = repliesRef.current;
    const target = index + delta;
    if (target < 0 || target >= current.length) return;
    const next = [...current];
    const [moved] = next.splice(index, 1);
    if (moved === undefined) return;
    next.splice(target, 0, moved);
    if (activeEditIndex !== null) {
      if (activeEditIndex === index) setEditingIndex(target);
      else if (activeEditIndex === target) setEditingIndex(index);
    }
    persistReplies(next);
  };

  const removeItem = (index: number) => {
    const current = repliesRef.current;
    if (index < 0 || index >= current.length) return;
    const next = current.filter((_, i) => i !== index);
    if (activeEditIndex !== null) {
      if (activeEditIndex === index) cancelEdit();
      else if (activeEditIndex > index) setEditingIndex(activeEditIndex - 1);
    }
    persistReplies(next, '已删除快捷回复');
  };

  const restoreDefaults = () => {
    cancelEdit();
    persistReplies([...defaultQuickReplies], '已恢复默认快捷回复');
  };

  const showRestoreButton = !isDefaultQuickReplies(replies);

  return (
    <Stack
      direction="vertical"
      gap={compact ? 'sm' : 'md'}
      className={compact ? 'qr-manager qr-manager--compact' : 'qr-manager'}
    >
      <SettingRow title="点击后直接发送" description="关闭时点击仅插入输入框">
        <Switch isSelected={autoSend} onChange={handleToggleAutoSend} aria-label="点击后直接发送" />
      </SettingRow>

      <Separator />

      <form className="qr-add-form" onSubmit={handleAdd} noValidate>
        <div className="qr-add-field">
          <TextField
            value={draft}
            onChange={(value) => {
              setDraft(value);
              if (draftError) setDraftError(undefined);
            }}
            placeholder={reachedLimit ? `已达上限（${maxQuickReplyCount} 条）` : '添加新的快捷回复'}
            isDisabled={reachedLimit}
            errorMessage={draftError}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                handleAdd();
              }
            }}
          />
        </div>
        <Button
          type="submit"
          variant={activeEditIndex === null ? 'primary' : 'secondary'}
          size="sm"
          isDisabled={reachedLimit || !draft.trim()}
          className="qr-add-submit"
        >
          添加
        </Button>
      </form>

      {replies.length === 0 ? (
        <div className="qr-empty">
          <p className="qr-empty-text">还没有配置快捷回复</p>
          <Button variant="secondary" size="sm" onPress={restoreDefaults}>
            恢复默认
          </Button>
        </div>
      ) : (
        <div className="qr-editor-list" role="list" aria-label="快捷回复列表">
          {replies.map((reply, index) => {
            const isEditing = activeEditIndex === index;
            if (isEditing) {
              return (
                <div key={reply} role="listitem" className="qr-editor-row qr-editor-row--editing">
                  <TextField
                    value={editDraft}
                    onChange={(value) => {
                      setEditDraft(value);
                      if (editError) setEditError(undefined);
                    }}
                    placeholder="输入快捷回复内容"
                    errorMessage={editError}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        saveEdit();
                      }
                    }}
                  />
                  <Stack direction="horizontal" gap="xs" justify="end">
                    <Button variant="secondary" size="sm" onPress={cancelEdit}>
                      取消
                    </Button>
                    <Button variant="primary" size="sm" isDisabled={!editDraft.trim()} onPress={saveEdit}>
                      保存
                    </Button>
                  </Stack>
                </div>
              );
            }

            return (
              <div key={reply} role="listitem" className="qr-editor-row">
                <span className="qr-editor-text" title={reply}>
                  {reply}
                </span>
                <div className="qr-row-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    isDisabled={index === 0}
                    aria-label="上移"
                    className="qr-icon-btn"
                    onPress={() => moveItem(index, -1)}
                  >
                    <ArrowUpIcon className="qr-icon--sm" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    isDisabled={index === replies.length - 1}
                    aria-label="下移"
                    className="qr-icon-btn"
                    onPress={() => moveItem(index, 1)}
                  >
                    <ArrowDownIcon className="qr-icon--sm" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    aria-label="编辑"
                    className="qr-icon-btn"
                    onPress={() => startEdit(index)}
                  >
                    <PencilIcon className="qr-icon--sm" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    aria-label="删除"
                    className="qr-icon-btn qr-icon-btn--danger"
                    onPress={() => removeItem(index)}
                  >
                    <TrashIcon className="qr-icon--sm" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {replies.length > 0 && (
        <Stack direction="horizontal" align="center" justify="between" className="qr-manager-footer">
          <span className="qr-count">
            共 {replies.length} / {maxQuickReplyCount} 条
          </span>
          {showRestoreButton ? (
            <Button variant="ghost" size="sm" onPress={restoreDefaults}>
              恢复默认
            </Button>
          ) : null}
        </Stack>
      )}
    </Stack>
  );
}
