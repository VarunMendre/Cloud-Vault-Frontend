export const showToast = (message, type = "info") => {
  window.dispatchEvent(
    new CustomEvent("global-toast", {
      detail: { message, type },
    })
  );
};
