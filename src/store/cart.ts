"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  calculatePlanTotalVnd,
  CLASSROOM_MIN_SEATS,
  type PlanId,
  type SingleSkillOption,
} from "@/lib/pricing";

export interface CartItem {
  id: string;
  planId: PlanId;
  selectedSkill?: SingleSkillOption;
  seatCount: number;
  totalVnd: number;
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addPlan: (payload: {
    planId: PlanId;
    selectedSkill?: SingleSkillOption;
    seatCount?: number;
  }) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  getTotalVnd: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      addPlan: ({ planId, selectedSkill, seatCount = 1 }) => {
        const normalizedSeats =
          planId === "classroom"
            ? Math.max(CLASSROOM_MIN_SEATS, Math.floor(seatCount))
            : 1;
        const normalizedSkill: SingleSkillOption | undefined =
          planId === "single_skill" ? selectedSkill ?? "reading" : undefined;

        const id =
          planId === "single_skill"
            ? `${planId}:${normalizedSkill}`
            : planId;

        const totalVnd = calculatePlanTotalVnd(planId, normalizedSeats);

        set((state) => {
          const filtered = state.items.filter((item) => item.id !== id);
          return {
            items: [
              ...filtered,
              {
                id,
                planId,
                selectedSkill: normalizedSkill,
                seatCount: normalizedSeats,
                totalVnd,
              },
            ],
            isOpen: true,
          };
        });
      },
      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),
      clearCart: () => set({ items: [] }),
      getTotalVnd: () =>
        get().items.reduce((sum, item) => sum + item.totalVnd, 0),
    }),
    {
      name: "green-ielts-cart-v1",
      partialize: (state) => ({ items: state.items }),
    }
  )
);
