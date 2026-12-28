import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, CreditCard, ShieldCheck, X } from 'lucide-react-native';
import type { SavedCard } from '../../../api/payment.api';
import { showToast } from '../../../components';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { useAddSavedCardMutation } from '../hooks/usePaymentMethods';

export interface AddCardModalProps {
  visible: boolean;
  onClose: () => void;
  onAdded?: (card: SavedCard) => void;
}

interface FormState {
  cardNumber: string;
  cardHolderName: string;
  expiry: string;
  isDefault: boolean;
}

const EMPTY_FORM: FormState = {
  cardNumber: '',
  cardHolderName: '',
  expiry: '',
  isDefault: false,
};

function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

interface ValidationResult {
  error: string | null;
  payload?: {
    cardNumber: string;
    cardHolderName: string;
    expiryMonth: number;
    expiryYear: number;
    isDefault: boolean;
  };
}

function validateForm(form: FormState): ValidationResult {
  const digits = form.cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) {
    return { error: 'Số thẻ không hợp lệ. Vui lòng kiểm tra lại.' };
  }
  const holder = form.cardHolderName.trim();
  if (holder.length < 2) {
    return { error: 'Vui lòng nhập tên chủ thẻ.' };
  }
  const match = /^(\d{2})\/(\d{2})$/.exec(form.expiry.trim());
  if (!match) {
    return { error: 'Ngày hết hạn phải có dạng MM/YY.' };
  }
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) {
    return { error: 'Tháng hết hạn không hợp lệ.' };
  }
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { error: 'Thẻ đã hết hạn.' };
  }
  return {
    error: null,
    payload: {
      cardNumber: digits,
      cardHolderName: holder.toUpperCase(),
      expiryMonth: month,
      expiryYear: year,
      isDefault: form.isDefault,
    },
  };
}

/**
 * Demo card form. The raw card number is only sent once to the backend (which masks it)
 * and is wiped from component state as soon as the modal closes. No CVV is collected.
 */
export function AddCardModal({ visible, onClose, onAdded }: AddCardModalProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const addCardMutation = useAddSavedCardMutation();

  const handleClose = () => {
    if (addCardMutation.isPending) return;
    setForm(EMPTY_FORM);
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    const result = validateForm(form);
    if (result.error || !result.payload) {
      setError(result.error ?? 'Thông tin thẻ không hợp lệ.');
      return;
    }
    setError(null);
    try {
      const card = await addCardMutation.mutateAsync(result.payload);
      setForm(EMPTY_FORM);
      showToast({
        type: 'success',
        title: 'Đã thêm thẻ',
        message: `Thẻ **** ${card?.last4 ?? '----'} đã được lưu.`,
      });
      onAdded?.(card);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể thêm thẻ. Vui lòng thử lại.'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetWrap}
        >
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <CreditCard size={20} color={colors.primary} strokeWidth={1.5} />
                <Text style={styles.title}>Thêm thẻ thanh toán</Text>
              </View>
              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeButton}
                accessibilityLabel="Đóng"
                activeOpacity={0.75}
              >
                <X size={20} color={colors.muted} strokeWidth={1.5} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
            >
              <View style={styles.noticeBox}>
                <ShieldCheck size={16} color={colors.emeraldStrong} strokeWidth={1.5} />
                <Text style={styles.noticeText}>
                  Thẻ demo: hệ thống chỉ lưu 4 số cuối, không lưu đủ số thẻ hay CVV.
                </Text>
              </View>

              {error ? (
                <View style={styles.errorBanner}>
                  <AlertCircle size={16} color={colors.dangerStrong} strokeWidth={1.5} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Số thẻ</Text>
              <TextInput
                value={form.cardNumber}
                onChangeText={(text) =>
                  setForm((prev) => ({ ...prev, cardNumber: formatCardNumberInput(text) }))
                }
                placeholder="4111 1111 1111 1111"
                placeholderTextColor={colors.subtle}
                keyboardType="number-pad"
                autoComplete="off"
                autoCorrect={false}
                style={[styles.input, styles.monoInput]}
              />

              <Text style={styles.label}>Tên chủ thẻ</Text>
              <TextInput
                value={form.cardHolderName}
                onChangeText={(text) =>
                  setForm((prev) => ({ ...prev, cardHolderName: text }))
                }
                placeholder="NGUYEN VAN A"
                placeholderTextColor={colors.subtle}
                autoCapitalize="characters"
                autoCorrect={false}
                style={styles.input}
              />

              <Text style={styles.label}>Ngày hết hạn</Text>
              <TextInput
                value={form.expiry}
                onChangeText={(text) =>
                  setForm((prev) => ({ ...prev, expiry: formatExpiryInput(text) }))
                }
                placeholder="MM/YY"
                placeholderTextColor={colors.subtle}
                keyboardType="number-pad"
                style={[styles.input, styles.monoInput, styles.expiryInput]}
              />

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Đặt làm thẻ mặc định</Text>
                <Switch
                  value={form.isDefault}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, isDefault: value }))
                  }
                  trackColor={{ false: colors.outline, true: colors.primary }}
                  thumbColor={colors.white}
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  addCardMutation.isPending && styles.submitButtonDisabled,
                ]}
                onPress={() => {
                  void handleSubmit();
                }}
                disabled={addCardMutation.isPending}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {addCardMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.submitText}>Lưu thẻ</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetWrap: {
    width: '100%',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 17,
    color: colors.ink,
  },
  closeButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.sm,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.emeraldStrong,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.dangerStrong,
  },
  label: {
    marginTop: spacing.sm,
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.muted,
  },
  input: {
    minHeight: layout.minTouchTarget,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.sansMedium,
    fontSize: 15,
    color: colors.ink,
  },
  monoInput: {
    fontFamily: fontFamily.monoMedium,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.5,
  },
  expiryInput: {
    width: 120,
  },
  switchRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
  submitButton: {
    marginTop: spacing.lg,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.white,
  },
});

export default AddCardModal;

