import * as FileSystem from 'expo-file-system/legacy'
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'

const MAX_BASE64_LENGTH = 6_500_000
const IMAGE_WIDTHS = [1200, 1000, 800]
const IMAGE_QUALITIES = [0.85, 0.7, 0.55]

export async function prepareAIImage(uri: string) {
  for (let index = 0; index < IMAGE_WIDTHS.length; index++) {
    const result = await manipulateAsync(
      uri,
      [{ resize: { width: IMAGE_WIDTHS[index] } }],
      { compress: IMAGE_QUALITIES[index], format: SaveFormat.JPEG }
    )

    const base64 = await FileSystem.readAsStringAsync(result.uri, {
      encoding: 'base64',
    })

    if (base64.length <= MAX_BASE64_LENGTH || index === IMAGE_WIDTHS.length - 1) {
      return base64
    }
  }

  throw new Error('Não foi possível preparar a imagem para análise')
}
