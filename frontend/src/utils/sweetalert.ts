import Swal, { type SweetAlertIcon } from "sweetalert2";

// Base mixin for centered, big alert modals (used for all CRUD/general alerts)
const CenteredBigSwal = Swal.mixin({
  position: "center",
  width: "32rem", // Big prominent popup (~512px wide)
  customClass: {
    popup:
      "rounded-2xl p-8 shadow-2xl border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 font-sans",
    title: "text-2xl font-extrabold text-gray-900 dark:text-zinc-100 mb-2",
    htmlContainer:
      "text-base text-gray-600 dark:text-zinc-400 my-3 leading-relaxed",
    confirmButton:
      "bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-base px-6 py-3 rounded-xl transition-all shadow-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED] focus:ring-offset-2 dark:focus:ring-offset-zinc-900 mx-2 cursor-pointer",
    cancelButton:
      "bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-200 font-semibold text-base px-6 py-3 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-gray-300 dark:focus:ring-zinc-700 focus:ring-offset-2 dark:focus:ring-offset-zinc-900 mx-2 cursor-pointer",
    actions: "mt-6 flex items-center justify-center gap-3",
    icon: "my-4 scale-125",
  },
  buttonsStyling: false,
});

/**
 * Show a big success alert in the middle of the screen
 */
export const showSuccessAlert = (title: string, text?: string) => {
  return CenteredBigSwal.fire({
    title,
    text,
    icon: "success",
    confirmButtonText: "OK",
  });
};

/**
 * Show a big error alert in the middle of the screen
 */
export const showErrorAlert = (title: string, text?: string) => {
  return CenteredBigSwal.fire({
    title,
    text,
    icon: "error",
    confirmButtonText: "Dismiss",
  });
};

/**
 * Show a big warning alert in the middle of the screen
 */
export const showWarningAlert = (title: string, text?: string) => {
  return CenteredBigSwal.fire({
    title,
    text,
    icon: "warning",
    confirmButtonText: "Understand",
  });
};

/**
 * Show a big confirmation dialog in the middle of the screen
 */
export const showConfirmDialog = async (options: {
  title: string;
  text?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  icon?: SweetAlertIcon;
}): Promise<boolean> => {
  const result = await CenteredBigSwal.fire({
    title: options.title,
    text: options.text || "",
    icon: options.icon || "warning",
    showCancelButton: true,
    confirmButtonText: options.confirmButtonText || "Yes, proceed",
    cancelButtonText: options.cancelButtonText || "Cancel",
    reverseButtons: true,
  });

  return result.isConfirmed;
};

/**
 * Show a confirmation dialog when the user tries to cancel/close a form or modal
 */
export const showCancelConfirmation = async (
  title: string = "Discard changes?",
  text: string = "Are you sure you want to cancel? Any unsaved changes will be lost.",
): Promise<boolean> => {
  const result = await CenteredBigSwal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Yes, cancel",
    cancelButtonText: "No, keep editing",
    reverseButtons: true,
  });

  return result.isConfirmed;
};

/**
 * Show a top-right toast notification (Specifically for Login and Logout)
 */
export const showTopRightToast = (
  title: string,
  icon: SweetAlertIcon = "success",
  timer: number = 3000,
) => {
  const Toast = Swal.mixin({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer,
    timerProgressBar: true,
    didOpen: (toast) => {
      toast.onmouseenter = Swal.stopTimer;
      toast.onmouseleave = Swal.resumeTimer;
    },
    customClass: {
      popup:
        "rounded-xl shadow-lg border border-gray-100 dark:border-zinc-800 p-4 bg-white dark:bg-zinc-900",
      title: "text-sm font-semibold text-gray-800 dark:text-zinc-100",
    },
  });

  return Toast.fire({
    icon,
    title,
  });
};

// Alias for backwards compatibility
export const showToast = showTopRightToast;

export default CenteredBigSwal;
