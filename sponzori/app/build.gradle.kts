plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "cz.fotosort.mobile"
    compileSdk = 35

    defaultConfig {
        applicationId = "cz.fotosort.mobile"
        minSdk = 33 // READ_MEDIA_IMAGES; cílem je Galaxy S25 (Android 15)
        // applicationId zůstává z dřívější „Fotosort Android“, aby šla nová verze nainstalovat přes starou
        targetSdk = 35
        ndk { abiFilters += "arm64-v8a" } // jen 64bit ARM telefony (S25); ML Kit jinak přibalí všechny architektury
        // Verzi měníš jen tady; versionCode se z ní dopočítá (1.2.3 → 10203), workflow z ní udělá release.
        versionName = "2.0.0"
        versionCode = versionName!!.split(".").fold(0) { acc, p -> acc * 100 + p.toInt() }
    }

    // Pevný debug klíč v repu: každý build je podepsaný stejně, takže APK jde instalovat přes starší verzi.
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.10.01"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("com.google.mlkit:text-recognition:16.0.1") // offline model přibalený v APK
    testImplementation("junit:junit:4.13.2")
}
