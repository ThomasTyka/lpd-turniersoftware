plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signatur und App-Schlüssel kommen von außen (scripts\android-app-bauen.ps1),
// nie aus dem Repository: C:\LPD\android-signatur\.
fun prop(name: String): String? = (project.findProperty(name) as String?)?.takeIf { it.isNotBlank() }

android {
    namespace = "de.letsplaydarts.turnier"
    compileSdk = 35

    defaultConfig {
        applicationId = "de.letsplaydarts.turnier"
        minSdk = 26
        targetSdk = 35
        // Bei jeder Änderung an der App erhöhen – die Tablets fragen dann „Update installieren?“ (P1-36).
        versionCode = 1
        versionName = "1.0"
        // E-42: gemeinsamer App-Schlüssel (leer = Laptop prüft nicht).
        buildConfigField("String", "APP_KEY", "\"${prop("lpdAppKey") ?: ""}\"")
    }

    buildFeatures { buildConfig = true }

    signingConfigs {
        create("lpd") {
            prop("lpdKeystore")?.let { storeFile = file(it) }
            storePassword = prop("lpdKeystorePass")
            keyAlias = prop("lpdKeyAlias")
            keyPassword = prop("lpdKeyPass")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("lpd")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
