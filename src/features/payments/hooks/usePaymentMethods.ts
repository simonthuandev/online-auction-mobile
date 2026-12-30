import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppApiError } from '../../../api/client';
import {
  addSavedCard,
  createDeposit,
  deleteSavedCard,
  getMyDeposits,
  getSavedCards,
  type AddSavedCardPayload,
  type AuctionDeposit,
  type AuctionDepositPage,
  type DepositStatus,
  type SavedCard,
} from '../../../api/payment.api';
import { generateIdempotencyKey } from '../../../lib/idempotency';

export const paymentMethodKeys = {
  all: ['paymentMethods'] as const,
  cards: () => [...paymentMethodKeys.all, 'cards'] as const,
  deposits: (status: DepositStatus | 'ALL') =>
    [...paymentMethodKeys.all, 'deposits', status] as const,
  depositsRoot: () => [...paymentMethodKeys.all, 'deposits'] as const,
};

export function useSavedCardsQuery(enabled = true) {
  return useQuery<SavedCard[], AppApiError>({
    queryKey: paymentMethodKeys.cards(),
    queryFn: getSavedCards,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useAddSavedCardMutation() {
  const queryClient = useQueryClient();
  return useMutation<SavedCard, AppApiError, AddSavedCardPayload>({
    mutationFn: (payload) => addSavedCard(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentMethodKeys.cards() });
    },
  });
}

export function useDeleteSavedCardMutation() {
  const queryClient = useQueryClient();
  return useMutation<void, AppApiError, string>({
    mutationFn: (id) => deleteSavedCard(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentMethodKeys.cards() });
    },
  });
}

export function useMyDepositsQuery(status: DepositStatus | 'ALL', enabled = true) {
  return useQuery<AuctionDepositPage, AppApiError>({
    queryKey: paymentMethodKeys.deposits(status),
    queryFn: () =>
      getMyDeposits({
        page: 1,
        pageSize: 50,
        ...(status === 'ALL' ? {} : { status }),
      }),
    enabled,
    staleTime: 15_000,
    retry: 1,
  });
}

export interface CreateDepositVariables {
  auctionId: string;
  cardId: string;
  /** Reuse the same key when retrying the same user intent. */
  idempotencyKey?: string;
}

/**
 * POST /api/deposits with mandatory Idempotency-Key (UUID v4).
 * Invalidates deposit history; caller invalidates auction deposit-status.
 */
export function useCreateDepositMutation() {
  const queryClient = useQueryClient();
  return useMutation<AuctionDeposit, AppApiError, CreateDepositVariables>({
    mutationFn: ({ auctionId, cardId, idempotencyKey }) =>
      createDeposit({
        auctionId,
        cardId,
        idempotencyKey: idempotencyKey ?? generateIdempotencyKey(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentMethodKeys.depositsRoot() });
    },
  });
}

export function formatCardExpiry(card: Pick<SavedCard, 'expiryMonth' | 'expiryYear'> | null | undefined): string {
  const month = card?.expiryMonth;
  const year = card?.expiryYear;
  if (typeof month !== 'number' || typeof year !== 'number') {
    return '--/--';
  }
  return `${String(month).padStart(2, '0')}/${String(year % 100).padStart(2, '0')}`;
}

export function formatCardBrand(brand: string | null | undefined): string {
  const value = (brand ?? '').trim();
  if (!value) return 'Thẻ';
  const upper = value.toUpperCase();
  if (upper === 'VISA') return 'Visa';
  if (upper === 'MASTERCARD') return 'Mastercard';
  if (upper === 'JCB') return 'JCB';
  if (upper === 'AMEX') return 'Amex';
  if (upper === 'NAPAS') return 'Napas';
  return value;
}

