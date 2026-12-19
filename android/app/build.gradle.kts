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
        targetSdk = 35
        versionCode = 1
        versionName = "0.1"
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

    buildFeatures { compose = true }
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
    testImplementation("junit:junit:4.13.2")
}
