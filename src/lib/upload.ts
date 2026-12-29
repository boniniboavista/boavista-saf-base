import { toast } from "sonner";
import { uploadImage } from "./api.functions";

export async function uploadAsset(file: File, _folder: "opponents" | "competitions"): Promise<string | null> {
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const { url } = await uploadImage({ data: { type: file.type, base64: dataUrl.split(",")[1] } });
    return url;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Falha no envio (use PNG, JPG ou WEBP de até 2 MB).");
    return null;
  }
}
