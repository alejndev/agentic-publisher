import { Env } from './types';
import { getValidAccessToken } from './auth';

interface RegisterUploadResponse {
  value: {
    uploadMechanism: {
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': {
        uploadUrl: string;
      };
    };
    asset: string;
  };
}

async function uploadImage(
  accessToken: string,
  personUrn: string,
  imageUrl: string
): Promise<string | null> {
  const imageRes = await fetch(imageUrl);
  if (!imageRes.ok) return null;

  const imageBuffer = await imageRes.arrayBuffer();
  const contentType = imageRes.headers.get('content-type') ?? 'image/jpeg';

  // Registrar upload con LinkedIn
  const registerRes = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: personUrn,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    }),
  });

  if (!registerRes.ok) {
    console.error('LinkedIn register upload failed:', await registerRes.text());
    return null;
  }

  const registerData = (await registerRes.json()) as RegisterUploadResponse;
  const uploadUrl =
    registerData.value.uploadMechanism[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ].uploadUrl;
  const assetUrn = registerData.value.asset;

  // Subir imagen
  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': contentType,
    },
    body: imageBuffer,
  });

  if (!uploadRes.ok) {
    console.error('LinkedIn image upload failed:', uploadRes.status);
    return null;
  }

  return assetUrn;
}

export async function publishToLinkedIn(
  env: Env,
  postText: string,
  imageUrl: string,
  articleLink: string
): Promise<void> {
  const token = await getValidAccessToken(env);
  const personUrn = env.LINKEDIN_PERSON_URN;

  const fullText = `${postText}\n\n---\n\nFuente: ${articleLink}`;

  const assetUrn = imageUrl ? await uploadImage(token, personUrn, imageUrl) : null;

  const shareContent: Record<string, unknown> = {
    shareCommentary: { text: fullText },
    shareMediaCategory: assetUrn ? 'IMAGE' : 'NONE',
  };

  if (assetUrn) {
    shareContent['media'] = [
      {
        status: 'READY',
        description: { text: 'Article image' },
        media: assetUrn,
        title: { text: 'Article' },
      },
    ];
  }

  const postRes = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author: personUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': shareContent,
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    }),
  });

  if (!postRes.ok) {
    throw new Error(`LinkedIn post failed ${postRes.status}: ${await postRes.text()}`);
  }
}
