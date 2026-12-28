import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

export interface PickedSheet {
  name: string;
  base64: string;
}
export interface PickedImage {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  uri: string;
}

/** Lets staff choose an Excel, CSV or JSON file; null when they cancel. */
export async function pickSheet(): Promise<PickedSheet | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
      "text/comma-separated-values",
      "application/json",
    ],
    copyToCacheDirectory: true,
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  if (Platform.OS === "web") {
    // On web the picker hands back a data URL: "data:<type>;base64,<data>".
    const comma = asset.uri.indexOf(",");
    return { name: asset.name, base64: asset.uri.slice(comma + 1) };
  }
  return { name: asset.name, base64: await new File(asset.uri).base64() };
}

/** Takes a photo of a card, or picks one from the gallery; null when cancelled or permission is refused. */
export async function pickCardImage(source: "camera" | "library"): Promise<PickedImage | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return null;
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], base64: true, quality: 0.7 };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.assets?.[0];
  if (result.canceled || !asset?.base64) return null;
  const mimeType = asset.mimeType === "image/png" || asset.mimeType === "image/webp" ? asset.mimeType : "image/jpeg";
  return { base64: asset.base64, mimeType, uri: asset.uri };
}
