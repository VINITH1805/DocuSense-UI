import { DecimalPipe } from "@angular/common";
import { Component, input, output } from "@angular/core";
import { MatButtonModule } from "@angular/material/button";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { ResearchState, pageLabel } from "../../core/archive.models";
import { Citation } from "../citation/citation";

@Component({
  selector: "ds-research-result",
  imports: [Citation, DecimalPipe, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: "./research-result.html",
  styleUrl: "./research-result.scss",
})
export class ResearchResult {
  readonly state = input.required<ResearchState>();
  readonly openChunk = output<number>();
  readonly retryRequested = output<void>();
  readonly pageLabel = pageLabel;
}
