import toast from "react-hot-toast";

import { getConnectUrls } from "../../services/github.api";

// The addresses hold a short-lived value, so they are fetched when clicked.
export const goToGithub = async (kind) => {
  try {
    const { data } = await getConnectUrls();
    window.location.assign(data[kind]);
  } catch (error) {
    toast.error(error.response?.data?.message || "Could not reach GitHub");
  }
};
