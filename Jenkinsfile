pipeline {
    agent { label 'iaserver' }

    triggers {
        pollSCM('')
    }

    environment {
        SONAR_SERVER = "sonar"
        REGISTRY = "registry.bluevaloris.com"
        IMAGE_NAME = "dev/testbv"
        DTRACK_URL = "http://10.8.0.1:8096"
        DOCKER_BUILDKIT = "1"
        COOLIFY_WEBHOOK = "https://coolify.bluevaloris.com/api/v1/deploy?uuid=p7y8lcey15e26zdvoguol9qw&force=false"
    }

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_COMMIT = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                    env.IMAGE_TAG = env.GIT_COMMIT.take(7)
                }
            }
        }

        stage('Code Analysis (SonarQube)') {
            steps {
                script {
                    try {
                        def scannerHome = tool 'SonarScanner'
                        withSonarQubeEnv("${SONAR_SERVER}") {
                            sh "${scannerHome}/bin/sonar-scanner -Dsonar.projectKey=testBV"
                        }
                    } catch (Exception e) {
                        echo "SonarQube analysis failed or tool not found, skipping..."
                    }
                    // Wait for the Quality Gate result
                    /*timeout(time: 5, unit: 'MINUTES') {
                        def qg = waitForQualityGate()
                        if (qg.status != 'OK') {
                            error "Pipeline aborted due to quality gate failure: ${qg.status}"
                        }
                    }   */
                }
            }
        }

        stage('Build & Push SHA') {
            steps {
                sh '''
                    docker build --no-cache --pull \
                        -t "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG" \
                        -f Dockerfile .
                '''
                script {
                    docker.withRegistry("https://${REGISTRY}", 'harbor-robot-dev') {
                        sh 'docker push "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG"'
                    }
                }
            }
        }

        stage('Generate & Upload SBOM') {
            steps {
                script {
                    docker.image('aquasec/trivy:latest').inside('-u root:root -v /var/run/docker.sock:/var/run/docker.sock --entrypoint=') {
                        sh '''
                            trivy image --image-src docker --cache-dir /tmp/trivy-cache \
                                --format cyclonedx --scanners vuln --output bom-testbv.json \
                                "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG"
                        '''
                    }
                }
                withCredentials([string(credentialsId: 'dependency-track-api-key', variable: 'DTRACK_API_KEY')]) {
                    sh '''
                        set +x
                        curl -fsS --connect-timeout 10 --max-time 60 -X POST "$DTRACK_URL/api/v1/bom" \
                            -H "X-Api-Key: $DTRACK_API_KEY" \
                            -F "autoCreate=true" \
                            -F "projectName=testbv" \
                            -F "projectVersion=$IMAGE_TAG" \
                            -F "bom=@bom-testbv.json"
                    '''
                }
            }
        }

        stage('Block on Critical Vulnerabilities') {
            steps {
                script {
                    docker.image('aquasec/trivy:latest').inside('-u root:root -v /var/run/docker.sock:/var/run/docker.sock --entrypoint=') {
                        sh '''
                            trivy image --image-src docker --cache-dir /tmp/trivy-cache --scanners vuln \
                                --ignore-unfixed --severity CRITICAL --exit-code 1 --format table \
                                "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG"
                        '''
                    }
                }
            }
        }

        stage('Promote latest') {
            steps {
                script {
                    docker.withRegistry("https://${REGISTRY}", 'harbor-robot-dev') {
                        sh '''
                            docker tag "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG" "$REGISTRY/$IMAGE_NAME:latest"
                            docker push "$REGISTRY/$IMAGE_NAME:latest"
                        '''
                    }
                }
            }
        }

        stage('Trigger Coolify Deploy') {
            steps {
                echo 'Déclenchement du build et déploiement via Coolify...'
                withCredentials([string(credentialsId: 'COOLIFY_TOKEN', variable: 'COOLIFY_API_TOKEN')]) {
                    sh 'set +x; curl -fsS --connect-timeout 10 --max-time 60 -w "\nHTTP Status: %{http_code}\n" -H "Authorization: Bearer $COOLIFY_API_TOKEN" -X POST "$COOLIFY_WEBHOOK"'
                }
            }
        }
    }

    post {
        always {
            cleanWs()
        }
        success {
            echo 'Pipeline testBV terminé avec succès ! Coolify prend le relais.'
        }
        failure {
            echo 'Le pipeline testBV a échoué. Coolify ne sera pas déclenché.'
        }
    }
}
