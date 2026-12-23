# Numele fișierelor și rândurile, ca o eroare din Google Play să se poată citi
-keepattributes SourceFile,LineNumberTable

# Ce cheamă pagina direct (FjPlugin.Direct)
-keepclassmembers class io.github.crstefanlab.fitness.** {
    @android.webkit.JavascriptInterface <methods>;
}
