import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as Facebook from "expo-auth-session/providers/facebook";
import * as AppleAuthentication from "expo-apple-authentication";
import { COLORS } from "../theme/tokens";

WebBrowser.maybeCompleteAuthSession();

export type OAuthProviderName = "google" | "apple" | "facebook" | "instagram";

export interface OAuthClientPayload {
  provider: OAuthProviderName;
  id_token?: string;
  access_token?: string;
  authorization_code?: string;
  redirect_uri?: string;
  full_name?: string;
}

interface Props {
  busy?: boolean;
  modeLabel?: "Sign In" | "Continue";
  onSubmitOAuth: (payload: OAuthClientPayload) => Promise<void>;
  onStatusMessage: (msg: string) => void;
}

const GOOGLE_WEB_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
const GOOGLE_ANDROID_ID = (process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || "").trim();
const GOOGLE_IOS_ID = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || "").trim();
const FACEBOOK_CLIENT_ID = (process.env.EXPO_PUBLIC_FACEBOOK_APP_ID || "").trim();
const APPLE_SERVICE_ID = (process.env.EXPO_PUBLIC_APPLE_CLIENT_ID || "").trim();
const INSTAGRAM_APP_ID = (process.env.EXPO_PUBLIC_INSTAGRAM_APP_ID || "").trim();

const HAS_GOOGLE_CONFIG = Boolean(GOOGLE_WEB_ID || GOOGLE_ANDROID_ID || GOOGLE_IOS_ID);
const HAS_FACEBOOK_CONFIG = Boolean(FACEBOOK_CLIENT_ID);
const HAS_APPLE_WEB_CONFIG = Boolean(APPLE_SERVICE_ID);
const HAS_INSTAGRAM_CONFIG = Boolean(INSTAGRAM_APP_ID);

const APPLE_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: "https://appleid.apple.com/auth/authorize",
  tokenEndpoint: "https://appleid.apple.com/auth/token",
};

const INSTAGRAM_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: "https://api.instagram.com/oauth/authorize",
};

function ConfiguredGoogleButton({
  busy,
  label,
  onSubmitOAuth,
  onStatusMessage,
}: {
  busy?: boolean;
  label: string;
  onSubmitOAuth: (payload: OAuthClientPayload) => Promise<void>;
  onStatusMessage: (msg: string) => void;
}) {
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: GOOGLE_WEB_ID || undefined,
    androidClientId: GOOGLE_ANDROID_ID || undefined,
    iosClientId: GOOGLE_IOS_ID || undefined,
    scopes: ["openid", "profile", "email"],
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === "success") {
      const idToken = response.authentication?.idToken || response.params?.id_token;
      const accessToken = response.authentication?.accessToken || response.params?.access_token;
      if (idToken || accessToken) {
        onSubmitOAuth({
          provider: "google",
          id_token: idToken || undefined,
          access_token: accessToken || undefined,
        });
      } else {
        onStatusMessage("Google did not return an identity or access token.");
      }
    } else if (response.type === "error") {
      onStatusMessage(response.error?.description || response.params?.error || "Google Sign-In failed.");
    }
  }, [response]);

  return (
    <TouchableOpacity
      style={[styles.socialBtn, { opacity: busy || !request ? 0.65 : 1 }]}
      disabled={busy || !request}
      onPress={() => promptAsync()}
    >
      <Text style={styles.providerBadge}>G</Text>
      <Text style={styles.socialText}>{label}</Text>
    </TouchableOpacity>
  );
}

function ConfiguredFacebookButton({
  busy,
  label,
  onSubmitOAuth,
  onStatusMessage,
}: {
  busy?: boolean;
  label: string;
  onSubmitOAuth: (payload: OAuthClientPayload) => Promise<void>;
  onStatusMessage: (msg: string) => void;
}) {
  const [request, response, promptAsync] = Facebook.useAuthRequest({
    clientId: FACEBOOK_CLIENT_ID,
    scopes: ["public_profile", "email"],
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === "success") {
      const accessToken = response.authentication?.accessToken || response.params?.access_token;
      if (accessToken) {
        onSubmitOAuth({ provider: "facebook", access_token: accessToken });
      } else {
        onStatusMessage("Facebook did not return an access token.");
      }
    } else if (response.type === "error") {
      onStatusMessage(response.error?.description || response.params?.error || "Facebook Sign-In failed.");
    }
  }, [response]);

  return (
    <TouchableOpacity
      style={[styles.socialBtn, { opacity: busy || !request ? 0.65 : 1 }]}
      disabled={busy || !request}
      onPress={() => promptAsync()}
    >
      <Text style={[styles.providerBadge, { color: "#60A5FA" }]}>f</Text>
      <Text style={styles.socialText}>{label}</Text>
    </TouchableOpacity>
  );
}

function ConfiguredAppleWebButton({
  busy,
  label,
  onSubmitOAuth,
  onStatusMessage,
}: {
  busy?: boolean;
  label: string;
  onSubmitOAuth: (payload: OAuthClientPayload) => Promise<void>;
  onStatusMessage: (msg: string) => void;
}) {
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "fithub", path: "auth/apple" });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: APPLE_SERVICE_ID,
      scopes: ["name", "email"],
      responseType: AuthSession.ResponseType.IdToken,
      redirectUri,
    },
    APPLE_DISCOVERY
  );

  useEffect(() => {
    if (!response) return;
    if (response.type === "success") {
      const idToken = response.params?.id_token;
      if (idToken) {
        onSubmitOAuth({ provider: "apple", id_token: idToken });
      } else {
        onStatusMessage("Apple Sign-In did not return an identity token.");
      }
    } else if (response.type === "error") {
      onStatusMessage(response.error?.description || response.params?.error || "Apple Sign-In failed.");
    }
  }, [response]);

  return (
    <TouchableOpacity
      style={[styles.socialBtn, { opacity: busy || !request ? 0.65 : 1 }]}
      disabled={busy || !request}
      onPress={() => promptAsync()}
    >
      <Text style={styles.providerBadge}></Text>
      <Text style={styles.socialText}>{label}</Text>
    </TouchableOpacity>
  );
}

function ConfiguredInstagramButton({
  busy,
  label,
  onSubmitOAuth,
  onStatusMessage,
}: {
  busy?: boolean;
  label: string;
  onSubmitOAuth: (payload: OAuthClientPayload) => Promise<void>;
  onStatusMessage: (msg: string) => void;
}) {
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "fithub", path: "auth/instagram" });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: INSTAGRAM_APP_ID,
      scopes: ["instagram_business_basic"],
      responseType: AuthSession.ResponseType.Code,
      usePKCE: false,
      redirectUri,
    },
    INSTAGRAM_DISCOVERY
  );

  useEffect(() => {
    if (!response) return;
    if (response.type === "success" && response.params?.code) {
      onSubmitOAuth({
        provider: "instagram",
        authorization_code: response.params.code,
        redirect_uri: redirectUri,
      });
    } else if (response.type === "error") {
      onStatusMessage(response.error?.description || response.params?.error || "Instagram Business Login failed.");
    }
  }, [response]);

  return (
    <TouchableOpacity
      style={[styles.socialBtn, { opacity: busy || !request ? 0.65 : 1 }]}
      disabled={busy || !request}
      onPress={() => promptAsync()}
    >
      <Text style={[styles.providerBadge, { color: "#F472B6" }]}>IG</Text>
      <Text style={styles.socialText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function SocialAuthButtons({
  busy = false,
  modeLabel = "Continue",
  onSubmitOAuth,
  onStatusMessage,
}: Props) {
  const [iosAppleAvailable, setIosAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === "ios") {
      AppleAuthentication.isAvailableAsync()
        .then(setIosAppleAvailable)
        .catch(() => setIosAppleAvailable(false));
    }
  }, []);

  async function handleNativeAppleSignIn() {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        onStatusMessage("Apple Sign-In did not return an identity token.");
        return;
      }
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
        .filter(Boolean)
        .join(" ")
        .trim();
      await onSubmitOAuth({
        provider: "apple",
        id_token: credential.identityToken,
        full_name: fullName || undefined,
      });
    } catch (e: any) {
      if (e?.code !== "ERR_REQUEST_CANCELED") {
        onStatusMessage(e?.message || "Apple Sign-In failed.");
      }
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>OR USE A SOCIAL ACCOUNT</Text>
        <View style={styles.dividerLine} />
      </View>

      {HAS_GOOGLE_CONFIG ? (
        <ConfiguredGoogleButton
          busy={busy}
          label={`${modeLabel} with Google`}
          onSubmitOAuth={onSubmitOAuth}
          onStatusMessage={onStatusMessage}
        />
      ) : (
        <TouchableOpacity
          style={[styles.socialBtn, styles.socialBtnNeedsSetup]}
          disabled={busy}
          onPress={() =>
            onStatusMessage(
              "Google Sign-In requires EXPO_PUBLIC_GOOGLE_CLIENT_ID (plus FITHUB_GOOGLE_CLIENT_IDS on backend) in .env."
            )
          }
        >
          <Text style={styles.providerBadge}>G</Text>
          <Text style={styles.socialText}>{`${modeLabel} with Google`}</Text>
          <Text style={styles.setupTag}>Needs Client ID</Text>
        </TouchableOpacity>
      )}

      {iosAppleAvailable ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={
            modeLabel === "Sign In"
              ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
              : AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
          }
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={14}
          style={{ width: "100%", height: 48 }}
          onPress={handleNativeAppleSignIn}
        />
      ) : HAS_APPLE_WEB_CONFIG ? (
        <ConfiguredAppleWebButton
          busy={busy}
          label={`${modeLabel} with Apple`}
          onSubmitOAuth={onSubmitOAuth}
          onStatusMessage={onStatusMessage}
        />
      ) : (
        <TouchableOpacity
          style={[styles.socialBtn, styles.socialBtnNeedsSetup]}
          disabled={busy}
          onPress={() =>
            onStatusMessage(
              Platform.OS === "ios"
                ? "Apple Sign-In requires an iOS dev/production build with FITHUB_APPLE_CLIENT_IDS configured on backend."
                : "Apple Sign-In works natively on iOS, or on Android with EXPO_PUBLIC_APPLE_CLIENT_ID (Apple Services ID) + FITHUB_APPLE_CLIENT_IDS."
            )
          }
        >
          <Text style={styles.providerBadge}></Text>
          <Text style={styles.socialText}>{`${modeLabel} with Apple / iOS`}</Text>
          <Text style={styles.setupTag}>{Platform.OS === "ios" ? "Dev Build" : "iOS / Web ID"}</Text>
        </TouchableOpacity>
      )}

      {HAS_FACEBOOK_CONFIG ? (
        <ConfiguredFacebookButton
          busy={busy}
          label={`${modeLabel} with Facebook`}
          onSubmitOAuth={onSubmitOAuth}
          onStatusMessage={onStatusMessage}
        />
      ) : (
        <TouchableOpacity
          style={[styles.socialBtn, styles.socialBtnNeedsSetup]}
          disabled={busy}
          onPress={() =>
            onStatusMessage(
              "Facebook Login requires EXPO_PUBLIC_FACEBOOK_APP_ID on mobile and FITHUB_FACEBOOK_APP_ID + FITHUB_FACEBOOK_APP_SECRET on backend."
            )
          }
        >
          <Text style={[styles.providerBadge, { color: "#60A5FA" }]}>f</Text>
          <Text style={styles.socialText}>{`${modeLabel} with Facebook`}</Text>
          <Text style={styles.setupTag}>Needs App ID</Text>
        </TouchableOpacity>
      )}

      {HAS_INSTAGRAM_CONFIG ? (
        <ConfiguredInstagramButton
          busy={busy}
          label={`${modeLabel} with Instagram`}
          onSubmitOAuth={onSubmitOAuth}
          onStatusMessage={onStatusMessage}
        />
      ) : (
        <TouchableOpacity
          style={[styles.socialBtn, styles.socialBtnNeedsSetup]}
          disabled={busy}
          onPress={() =>
            onStatusMessage(
              "Meta retired personal Instagram login on Dec 4, 2024. Use Facebook Login for personal accounts, or configure Business Login via EXPO_PUBLIC_INSTAGRAM_APP_ID."
            )
          }
        >
          <Text style={[styles.providerBadge, { color: "#F472B6" }]}>IG</Text>
          <Text style={styles.socialText}>{`${modeLabel} with Instagram`}</Text>
          <Text style={styles.setupTag}>Business / via FB</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  socialBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 14,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  socialBtnNeedsSetup: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  providerBadge: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 15,
    width: 20,
    textAlign: "center",
  },
  socialText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 14,
    flex: 1,
  },
  setupTag: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
  },
});
