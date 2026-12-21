# Automatisation E2E locale

Ce dossier ajoute un cycle autonome : lecture des digests `latest`, comparaison PostgreSQL,
file sérielle, nettoyage BuildNivo, notifications SMTP. Il ne démarre pas les serveurs UI,
ne déploie rien et n'installe aucun cron. Le hub et ses endpoints restent inchangés.

## Dépôts Harbor et correspondances

Source locale : `.brief-harbor-repos.txt` (dépôts existants) et `.brief-images-dev.txt`
(images présentes sur le serveur de développement). Le nom historique indique l'environnement
attendu ; les domaines cibles documentés par les suites distinguent notamment Portage dev et
Launchpad staging. Un dépôt staging ne remplace pas automatiquement un dépôt dev absent.
Tous les dépôts surveillés utilisent le tag `latest`.

| Application / rôle | Ancien nom d'image (identité conservée) | Nouveau dépôt Harbor |
| --- | --- | --- |
| buildnivo / front | app-buildnivo-dev | dev/app-buildnivo |
| buildnivo / api | api-buildnivo-dev | `dev/api-buildnivo` |
| bvtech / front | bluevaloris-tech | dev/bluevaloris-tech |
| bvtech / api | bv-tech-api | dev/bv-tech-api |
| bvbusiness / front | bvb-frontend-staging | staging/bvb-frontend |
| bvbusiness / api | bvb-back-staging | staging/bvb-back |
| bvinvest / front | bluevaloris-invest-frontend | dev/bluevaloris-invest-frontend |
| bvinvest / api | bluevaloris-invest-backend | dev/bluevaloris-invest-backend |
| emiragate / front | emiragate-frontend-dev | `dev/emiragate-frontend` |
| emiragate / api | emiragate-api | `dev/emiragate-api` |
| bvportage / front | bluevaloris-portage-app-v1-staging | `dev/bluevaloris-portage-app-v1` |
| bvportage / api | bluevaloris-portage-api-v1 | `dev/bluevaloris-portage-api-v1` |
| bvportageFreelance / front | bluevaloris-portage-app-v1-staging | `dev/bluevaloris-portage-app-v1` |
| bvportageFreelance / api | bluevaloris-portage-api-v1 | `dev/bluevaloris-portage-api-v1` |
| creerailleurs / front | creerailleurs-front-dev | `dev/creerailleurs-front` |
| creerailleurs / api | creerailleurs-api-devprod | `dev/creerailleurs-api` |
| launchpad / front | bluevaloris-tech-staging | staging/bluevaloris-tech |
| launchpad / api | bv-tech-api-staging | staging/bv-tech-api |

Correspondances établies à partir de l'image réellement servie à chaque adresse testée. Les deux
suites Portage ciblent `dev.bluevalorisportage.com`, donc les dépôts `dev/`, malgré le suffixe
historique `staging` du front. L'API dev de Créer Ailleurs (`dev/creerailleurs-api`, ancien
`creerailleurs-api-devprod`) est publiée par la branche `develop` et n'est pas déployée sur devserver.

Le digest détecte une publication du tag dans le registre ; il ne confirme pas que le serveur
a déjà terminé son redéploiement. Aucun accès Jenkins n'est utilisé pendant un cycle.

## Configuration

Node.js 22.16+ ou 24 recommandé (`fetch`, `AbortSignal.any`, tests Node sans isolation).
Depuis la racine du checkout :

```bash
npm --prefix e2e-tests ci --ignore-scripts
node e2e-tests/automation/run-cycle.js --dry-run --mock --apps buildnivo,bvtech,bvbusiness
```

L'installation ignore le `postinstall` existant qui téléchargerait les navigateurs Playwright.
Pour une exécution réelle, Chromium et ses dépendances doivent déjà être installés.
Configurer `e2e-tests/.env` à partir de `e2e-tests/.env.example` ou injecter les variables
depuis le gestionnaire de secrets. L'environnement du processus est prioritaire sur ce fichier.
Ne jamais versionner un `.env`, afficher ses valeurs ou passer un secret en argument de commande.

| Variable | Usage |
| --- | --- |
| `DATABASE_URL` | Base d'historisation existante, commune aux app-servers et au cycle |
| `REGISTRY_URL` | URL de base Harbor ; défaut `https://registry.bluevaloris.com`, sans chemin, identifiants ou paramètres |
| `REGISTRY_USER` | Utilisateur Harbor ou compte robot, injecté par environnement |
| `REGISTRY_PASSWORD` | Mot de passe ou secret du compte robot, injecté par environnement |
| `SMTP_HOST`, `SMTP_PORT` | Hôte et port SMTP |
| `SMTP_USER`, `SMTP_PASSWORD` | Authentification SMTP, omise si le relais n'en demande pas |
| `SMTP_FROM` | Expéditeur |
| `SMTP_SECURE` | `true` sur 465 ; `false` pour STARTTLS sur 587 |
| `MAIL_ALERT_TO` | Destinataires des alertes, séparés par des virgules |
| `MAIL_SUMMARY_TO` | Destinataires du récapitulatif, séparés par des virgules |
| `AUTOMATION_RUN_TIMEOUT_MS` | Délai maximal d'une suite ; défaut quatre heures, plage autorisée une seconde à un jour |

La lecture commence sans authentification sur `/v2/<repository>/manifests/latest`.
Sur HTTP 401, le challenge `Www-Authenticate: Bearer` fournit `realm`, `service` et
`scope=repository:<repository>:pull`. Le cycle demande un jeton au realm avec Basic construit
uniquement à partir de `REGISTRY_USER` et `REGISTRY_PASSWORD`, puis réessaie avec Bearer.
Les réponses `token` et `access_token` sont acceptées. Aucun cache de jetons ni configuration
Docker/Jenkins n'est utilisé ; `REGISTRY_AUTH` n'est plus utilisé pour l'authentification.
Le realm doit avoir la même origine que `REGISTRY_URL` pour recevoir les identifiants.
Toutes les requêtes refusent les redirections et partagent le même délai maximal de dix secondes
par image. Utiliser HTTPS pour protéger Basic ; une surcharge HTTP explicite reste possible.
Les erreurs restent génériques, sans réponse brute, secret ou jeton dans les journaux.
Le compose du dépôt transmet les trois variables au conteneur.

Les quatre types Accept OCI index, Docker manifest-list v2, Docker manifest v2 et OCI manifest
sont demandés ensemble à chaque lecture, y compris après authentification. La comparaison
utilise exclusivement `Docker-Content-Digest` (SHA-256), normalisé en minuscules ; aucun choix
de plateforme ni recalcul à partir du JSON ne change la représentation comparée.

Dans **`e2e-tests/apps/creerailleurs/.env` réel non committé**, mettre manuellement
`BASE_URL=https://dev.creerailleurs.com`. Le `.env.example` et le fallback de la configuration
Playwright utilisent déjà cette URL ; le `.env` existant peut encore surcharger cette valeur.
Les libellés d'URL du hub n'ont pas été modifiés.

## Simulation et exécution

```bash
node e2e-tests/automation/run-cycle.js --dry-run --mock --apps buildnivo,bvtech,bvbusiness
node e2e-tests/automation/run-cycle.js --dry-run --apps buildnivo,bvtech,bvbusiness
```

La première commande est entièrement hors ligne : seule l'API BuildNivo a changé,
empreinte inchangée pour BV Tech, premier passage pour BV Business. Elle affiche la file,
le nettoyage prévu et les notifications prévues. `--mock` est refusé sans `--dry-run`.

La seconde lit réellement le registre et PostgreSQL, prend le verrou si la DB est disponible,
initialise ou migre le schéma de suivi sous verrou, y compris en dry-run réel, sans modifier
les digests connus. Elle n'appelle pas les API des app-servers, ne lance ni suite ni nettoyage
et n'envoie aucun mail. Aucune empreinte n'est consommée par une simulation.
Sans DB, aucune suite n'est lancée. Une erreur registre est isolée par image : les autres
images du projet et les autres projets restent vérifiés. Si une autre image a changé,
le projet reste à tester ; sinon son état est indéterminé et il n'est pas lancé.

Après validation locale, démarrer les neuf serveurs existants dans un autre terminal :

```bash
npm --prefix e2e-tests start
node e2e-tests/automation/run-cycle.js
```

`--apps appKey,appKey` limite la sélection ; son absence sélectionne les neuf apps.
Avant chaque lancement réel, les neuf `/status` doivent être accessibles et inactifs.
Une suite active ou un statut inaccessible interrompt la file sans attendre indéfiniment.
Les lancements manuels depuis l'UI doivent être évités pendant un cycle : les endpoints
existants ne fournissent pas de réservation atomique commune à l'UI et à l'automatisation.

## Persistance, séquentialité et erreurs

`apps.js` décrit les ports et un tableau `images` de triplets `{ role, image, repository }` par projet,
avec un rôle unique par image. `image` conserve le nom historique utilisé par `deploy_watch` ;
`repository` porte le chemin Harbor, ou NULL quand la correspondance est indéterminée. Un projet peut n'avoir qu'une entrée `front`.
`deploy-watch.js` réutilise **le pool singleton
de `database/db.js`**, sans créer de nouvelle connexion applicative ou de second pool.
Le cycle réserve un client de ce pool pour garder le verrou PostgreSQL consultatif
de session pendant toute la file et le récapitulatif. `pg_try_advisory_lock` est non bloquant :
un second cycle logue explicitement le tour ignoré, sans mail ni lancement. Les processus
doivent partager la même base PostgreSQL. Une perte du client annule les lancements suivants.

La table est décrite dans `database/schema.sql` et créée de façon idempotente par
`deploy-watch.js` après acquisition du verrou. La migration est faite **en place**, dans une
transaction : ajout de `role` avec la valeur `front` pour les anciennes lignes, remplacement
de l'ancienne clé primaire `app_key` par `(app_key, role)`, puis retrait du défaut de `role`.
Les neuf digests front, noms d'images et dates existants sont conservés. Une deuxième
ouverture accepte le schéma déjà migré. Une erreur annule toute la transaction.
Le rôle PostgreSQL doit pouvoir créer et modifier cette table. La migration s'applique aussi
en dry-run réel, comme la création de table existante ; `--dry-run --mock` reste sans DB.
Les nouvelles lignes API seront créées lors de leur première vérification hors dry-run.

| Colonne | Sens |
| --- | --- |
| `app_key text not null` | Suite concernée ; les deux suites Portage restent indépendantes |
| `role text not null` | `front` ou `api` ; clé primaire composite `(app_key, role)` |
| `image_name text not null` | Image exacte, sans registre ni tag |
| `last_digest text` | Dernier digest dont le run est terminé ; NULL tant qu'aucun run n'est acquitté |
| `checked_at timestamptz not null` | Date de la dernière lecture réussie du registre et de la comparaison en DB |

La migration Harbor conserve les clés `(app_key, role)`, `image_name` et les digests enregistrés.
Le changement de chemin seul ne déclenche donc aucune suite ; aucune migration de données
supplémentaire n'est requise. Si Harbor a republié un manifeste avec un autre digest, les suites
correspondantes seront déclenchées, même si le contenu applicatif est identique. Sans lecture
réseau et de la base réelle, ce cas reste à vérifier. Avant le premier cycle réel, comparer en
`--dry-run`. Si toutes les empreintes ont changé à cause du transfert de registre, l'amorçage
le plus simple est un cycle initial assumé qui teste puis acquitte les nouveaux digests.
Ne pas vider `deploy_watch`, ce qui forcerait également tous les tests.

Premier passage, changement de nom historique ou de digest d'au moins une image : suite à tester.
Tous les digests lus avant le lancement sont acquittés ensemble dans une seule requête après
un run terminé, même échoué, pour éviter une répétition à chaque cron sur la même version.
Un déploiement survenu pendant le run reste donc détectable au cycle suivant.
Si une image n'a pas pu être vérifiée, aucun digest du projet n'est acquitté : le récapitulatif
et les logs signalent l'état incomplet pour permettre une reprise avec toutes les images.
Une suite non lancée, interrompue, inconnue ou un nettoyage échoué laisse le digest à reprendre.
Un changement de nom d'image remet `last_digest` à NULL. Une erreur registre laisse la ligne intacte.

`app-runner.js` ouvre `/events` **avant** `POST /run` et attend la fin du run, avec vérification
de `/status`. Les compteurs et noms des tests échoués sont extraits des événements existants
avec les parseurs de `history.js`. Aucun endpoint supplémentaire n'est nécessaire et aucune
lecture d'un ancien run n'est utilisée pour décider du résultat courant.
Une perte de flux ou un dépassement de délai produit un résultat indéterminé : le cycle
ne tue pas la suite distante ; si son arrêt ne peut pas être confirmé, la file est interrompue.

`cycle.js` enchaîne les apps avec des `await`. Après BuildNivo uniquement, il démarre un
sous-processus asynchrone pour la configuration **existante**
`playwright.buildnivo.cleanup.config.ts`, puis attend sa fermeture avant l'app suivante,
que les tests aient réussi ou échoué. Un nettoyage échoué interrompt la file ; aucun nettoyage
n'est associé aux huit autres apps. La sortie du sous-processus est ignorée pour éviter
la reproduction de données sensibles dans les logs de l'automatisation.

`mailer.js` envoie une alerte dès l'échec constaté, avant le nettoyage, puis **un récapitulatif
par cycle complet** : apps inchangées, simulées, différées, indéterminées, testées et compteurs.
Ce choix permet d'associer chaque mail à une détection sans ajouter de planificateur quotidien.
Un cycle ignoré par le verrou n'envoie rien. Un destinataire absent ou vide produit un
avertissement mentionnant le nom de variable ; un défaut SMTP ne bloque jamais la file.
Les logs ne contiennent ni credentials, ni réponses brutes, ni dumps de tests. Les valeurs
sensibles connues par leurs variables d'environnement sont masquées dans les corps des mails.

## Tests de l'automatisation

```bash
node --test --test-isolation=none e2e-tests/automation/automation.test.js
```

Les tests injectent registre, client PostgreSQL, transport SMTP et API SSE simulés ; aucun
serveur ni service réel n'est requis. Ils vérifient la comparaison, le verrou, l'ordre sériel,
les résultats SSE, la rupture de flux, le nettoyage attendu, les destinataires et le dry-run.

Il n'existe pas de `tsconfig.json` à la racine de `e2e-tests`. Les configurations présentes
dans le dépôt se vérifient avec :

```bash
cd e2e-tests
npx --no-install tsc --noEmit -p apps/bvportage-freelance/tsconfig.json
cd ../e2e-platform
npx --no-install tsc --noEmit
```

Si le système de fichiers refuse d'exécuter le shim `tsc`, appeler le même compilateur
avec `node e2e-tests/node_modules/typescript/bin/tsc --noEmit -p CHEMIN_TSCONFIG`
depuis la racine du dépôt. Les nouveaux scripts sont JavaScript CommonJS, sans nouveau projet TS.

Validation locale de la migration Harbor : 19 tests Node, dont 17 réussis et 2 en échec
car le module `pg` est absent du checkout (tests SSE chargeant `database/history.js`).
Aucune dépendance n'a été installée. Les quatre cas registre/migration passent et couvrent
l'authentification, les erreurs, les en-têtes OCI/multiarchitecture et la conservation des
identités historiques. Tous les appels registre des tests utilisent un `fetchImpl` simulé.
Aucune validation contre Harbor ou PostgreSQL réel n'a été effectuée.

## Cron après validation uniquement

Exemple toutes les trente minutes, à adapter aux chemins absolus du checkout validé,
du binaire Node et d'un fichier de logs accessible :

```cron
*/30 * * * * cd /chemin/absolu/du/checkout && /chemin/absolu/vers/node e2e-tests/automation/run-cycle.js >> /chemin/absolu/vers/automation.log 2>&1
```

Les variables proviennent du `.env` ignoré ou d'un environnement de service protégé,
jamais de la ligne cron. Aucun cron n'a été installé par cette mission.

La crontab hors dépôt vise actuellement `test-bluevaloris`, alors que le conteneur se nomme
`testbv-test-bluevaloris`. Corriger ce nom dans la crontab lors de l'intervention serveur ;
aucune modification hors dépôt n'est effectuée ici.
